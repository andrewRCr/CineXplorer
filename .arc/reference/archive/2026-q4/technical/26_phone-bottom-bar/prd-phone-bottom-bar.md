# PRD: Phone Bottom Bar

**Type:** Technical
**Form:** detailed · PRD
**Class:** Heavy
**Status:** Complete
**Created:** 2026-12-21

---

## 1. Introduction/Overview

Below 1024px, the site's navigation is one 65px row at the top (`PhoneNavBar`): Open menu, the wordmark, Search films
and the account control. The other pages sit behind Open menu, in a drawer (`NavDrawer`): Explore and, for a signed-in
visitor, "Log a film", Watchlist, Library and History. Home has no entry there; the wordmark leads to it.

So each of the drawer's pages is two taps away, the drawer hides which page is current, and the wordmark sits second in
its row. Phone apps put their pages in a bar at the foot of the screen, in reach of a thumb, with the current one
marked. This work does the same, and restyles the top bar to match:

- **A floating bar of five page icons** at the foot of the screen replaces the drawer.
- **The top bar** keeps the wordmark, search, Log and the account control.
- **Both fold away as the page scrolls down,** leaving one round button, and come back on a scroll up or a press.

The design was settled in `draft-phone-bottom-bar.md`, which holds the alternatives in full; every binding decision is
stated here.

**Terms.**

- **The bottom bar** or **the pill:** the new bar. **The top bar:** the site's header (`NavBar`). **The filter bar:**
  the row under the top bar on the catalog's pages (`CollapsibleSubNav`), with Genre, Year, Advanced filters and Sort,
  and the **advanced filters** that open beneath it (`AdvancedFiltersPanel`).
- **The shell:** the bottom bar, the top bar and, on the catalog's pages, the filter bar.
- **Narrow:** below the theme's `lg` breakpoint (64rem, 1024px at the default text size). **Wide:** from `lg` up.
- **Phone:** a narrow window that is also below `md` (48rem, 768px) or under 30rem (480px) tall, as a phone on its side
  is. **Tablet:** any other narrow window.
- **Folded** and **open:** the shell's two states on a phone (R13).
- **The bar's clearance:** the distance from the screen's foot to the open pill's top. It is the pill's 12px lift, its
  height and the safe-area inset: 72px plus the inset at the default text size.

## 2. Goals

1. On a phone or a tablet, each of the five pages is one tap from the open bar when nothing covers it, and the current
   one is marked.
2. Signed in, Log is one tap from the top bar's usual row. While the account menu is open, the first tap outside it, on
   a page's link or on Log, only closes it (R15).
3. While a visitor scrolls down a phone's page, one round button is all the navigation that covers it, and one press or
   a scroll up brings everything back.
4. Nothing a fold hides can take focus, a tap or a screen reader's cursor, and a fold never leaves focus on something
   it hid. Focus never rests on one of the bar's links behind the open filters.
5. What a visitor scrolls or tabs to isn't left under either bar, within the limits R23 states.
6. The two bars read as one shell in every palette and both color modes, and every icon, label and focus ring on them
   meets its contrast floor over any content.
7. One phone shell to maintain: the drawer is gone at every width.

## 3. User Stories

- As a phone user, I want the site's pages in reach of my thumb, and to see which one I'm on.
- As a phone user scrolling through films, I want the navigation out of the way, and back when I want it.
- As a signed-in visitor, I want to log a film without opening a menu first.
- As a signed-out visitor, I want to see what an account adds, and to land on the page I asked for once I sign in.
- As a keyboard or screen-reader user, I want never to land on a part of the navigation I can't see, and one clear way
  to bring it back when it folds.
- As a visitor with large text or a zoomed page, I want both bars to fit my screen.

## 4. Requirements

Every requirement is **P0**.

### The bottom bar

**R1.** The bar holds five links, in this order: Home, Explore, Watchlist, Library, History. Each is an icon alone,
named by its page:

| Page | Address | Icon (outlined, filled) | Current on |
| --- | --- | --- | --- |
| Home | `/` | `RiHome5Line`, `RiHome5Fill` | `/` |
| Explore | `/browse` | `RiCompass3Line`, `RiCompass3Fill` | The three release windows (`catalogWindow`) |
| Watchlist | `/watchlist` | `RiBookmarkLine`, `RiBookmarkFill` | `/watchlist` |
| Library | `/library` | `RiStackLine`, `RiStackFill` | `/library` |
| History | `/history` | `RiHistoryLine`, `RiHistoryFill` | `/history` |

The current page's link shows its filled icon on a tinted pill and carries `aria-current="page"`. The others show the
outlined icon. On any other page, such as a film's or the search results, no link is current.

**R2.** Signed out, the bar is the same. Watchlist, Library and History lead to sign-in, and on to the page asked for
after signing in. This works already: `ProtectedRoute`, which all three pages sit under, sends the visitor to sign-in
with the page's address, and `Login` goes on to it (`returnPathFrom`). On a detour, `Login` hands the address to
`Register` or `ForgotPassword` (`authPathFor`), and they hand it back (`loginPathFor`). The bar has the same five links
while the sign-in check is still running. The wide bar still shows a signed-out visitor Explore alone.

**R3.** The bar shows in every narrow window, on every page that has the site's header, sign-in, register and forgot
password included. From `lg` the wide bar shows, unchanged but for how its account menu closes (R15) and its search
field's height at large text (R11). CSS switches between them, as it switches the two top rows today (`NavBar`).
`NavDrawer` goes, with the parts of `MainNavLinks` only it uses (`direction`, `onNavigate`).

**R4.** The pill's shape:

- It is a capsule 60px tall, 12px in from the screen's sides and 12px above its foot, plus
  `env(safe-area-inset-bottom)`. It is never wider than 440px, and is centered.
- Each link is at least 48px by 48px (`touchTarget`, which is set in `rem` and grows with the browser's text size). The
  pill is 12px taller than a link of that height, and the links share its width equally. The tint behind the current
  icon fills its link's height, up to 56px wide.
- A focused link's ring, 2px wide and 2px clear of the link, shows whole inside the pill. So a link is never taller than
  it is wide: where large text narrows the links, their height follows, or the ring would cross the pill's round ends.
- Where five 48px links don't fit, as at a large text size, the pill first gives up its 12px at the sides, then its
  links narrow, never below 24px (WCAG 2.5.8).

**R5.** Both bars share one surface, frosted: the `layer-01` color, partly see-through, over an 18px blur of what is
behind it with its saturation raised by half (`blur(18px) saturate(1.5)`).

- The surface is a new semantic token, `bar-surface`, set in each palette and mode to the lowest opacity, from 72% up,
  at which R6's checks pass:

  | | Dark | Light |
  | --- | --- | --- |
  | Marquee | 72% | 80% |
  | GitHub Primer | 81% | 87% |
  | IBM Carbon | 83% | 90% |
  | GitLab Pajamas | 87% | 89% |
  | Material Design 3 | 72% | 83% |

- It is solid `layer-01` where the browser has no `backdrop-filter`, where the visitor asks for reduced transparency
  (`prefers-reduced-transparency`), and on the top bar while phone search is open (R11) and while the page is at its
  top, where nothing is behind the bar to show through. The top bar turns see-through as soon as the page scrolls.
- The pill has a 1px `border-strong-01` border and a shadow. The top bar has a 1px `border-subtle-01` bottom edge and a
  softer shadow.
- The filter bar keeps its solid surface.

**R6.** Colors on the surface, each held to its floor in `contrast-checks.ts` with the surface laid over black, over
white and in its solid form, in every palette and mode:

| What | Color | Against | Floor |
| --- | --- | --- | --- |
| The current page's icon | `tertiary` | A 14% `tertiary` tint on the surface | 3:1 |
| The other pages' icons | `on-muted` | The surface | 3:1 |
| The folded button's icon (R19) | `tertiary`, or `foreground` for the neutral one | The surface | 3:1 |
| The top bar's icons | `foreground` | The surface | 3:1 |
| The wordmark, "Sign in" | `foreground` | The surface | 4.5:1 |
| Focus rings | `ring` | The surface | 3:1 |
| The search field's border | `border-strong-01` | The solid surface only | 3:1 |

`resolveColorStack` already composites layers this way. A browser keeps each blend in whole channels and can round them
down, so a pair has to reach its floor by the exact sum and by the rounded one. A disabled control has no floor, as the
search field's own button is while the field is empty (WCAG 1.4.3, 1.4.11).

### The top bar

**R7.** In a narrow window the top bar holds, from the left: the wordmark; then, at its right, Search films, Log and
the account control. Signed out there is no Log, and the account control is the Sign in link.

- **Search films** takes Remix's icon (`RiSearchLine`).
- **Log** is an icon button named "Log a film", a pen (`LuPen`) the size of the bar's other icons, 20px at the default
  text size. It opens the shared log dialog (`useLogDialog`), as the drawer's button does today. It shows only once the
  visitor is known to be signed in.
- **The account control** keeps its menu, which holds Sign out alone. Its button is named by the visitor's username, and
  "Account" until that has loaded.
- The bar stays 65px tall (`layout-navbar`), its full width, at every text size.

**R8.** The top bar's buttons, Close search among them, and the Sign in link are round-ended and at least 48px by 48px,
their highlight drawn only on hover, press or focus. At a large text size they stop growing 4px short of the bar's
edges, above and below, so a focus ring shows whole. "Sign in" ends at least 16px from the bar's right edge, as
`phone-width.spec.ts` checks today.

**R9.** Where the row would overflow, at a large text size or a high zoom, the wordmark shows its image alone and keeps
"CineXplorer" as its name. If the row still overflows, its controls narrow, never below 24px.

**R10.** Log's focus. When the log dialog closes, focus returns to the button that opened it, as today. For the narrow
bar that is the new Log button, in place of Open menu (`logFocusIds.phone`). `useLogDialog` still picks whichever bar's
button shows after a resize. If neither shows, focus goes to the search field if phone search is open, or to the folded
button if the shell is folded.

**R11.** Phone search works as it does today (`PhoneNavBar`, `SearchField`): Search films opens the field in the top
bar in place of its other controls, and closing it returns focus to Search films. While it is open the top bar is
solid, since the field's border reads only against a solid bar. Close search is one of the bar's buttons (R8). The
field keeps today's look: its own Search button stays 36px at the default text size, and the field shows focus by its
border, as the app's text fields do. It never grows past the bar, in a wide window either. Its suggestions can reach the
bottom of the screen, and lie over the pill. A search sent from a sign-in page opens the results with focus on the
page's body, as today, since `BaseLayout` builds the page frame anew between the sign-in pages and the rest.

### Folding

**R12.** One state drives the shell. It is new and shared: the top bar, the pill, the filter bar, the back-to-top
button (R26) and the notices (R25) read it. It belongs to the page frame (`BaseLayout`), and is kept in memory only.

**R13.** The shell folds on a phone only. On a tablet both bars stay open, and so does the shell if a phone's window
becomes a tablet's or a wide one while folded. On tablets and wide screens the filter bar keeps sliding away on its
own, by R14's rule. A window that becomes a phone's, as when a small tablet is turned upright, starts with the whole
shell open, the filter bar included, even if that had slid away.

**R14.** When it folds and opens by scrolling. The rule is the filter bar's today (`BrowseControlsSection`), moved to
one piece of code that the shell and the filter bar both use:

- The page's position is read once per frame in which it scrolled.
- A change of direction counts once the page has moved 15px back from the furthest point it reached.
- **It folds** when the page is moving down and is far enough from its top, unless something is keeping it open (R15):
  64px or more for the shell on a phone, and 200px or more for the filter bar on tablets and wide screens.
- **It opens** when the page's direction turns up, and whenever the page is less than that distance from its top.

A list restoring its place (`useScrollPersistence`), a skip link and an anchor scroll the page as a visitor does, and
fold and open the shell the same way.

**R15.** It stays open while any of these is open: phone search, the filter bar's Genre, Year and Sort lists, or the
advanced filters' Language list and genre picker. It also stays open while a year or rating field in the advanced
filters has focus.

- The account menu closes once the page has moved 8px from where the menu opened, at every width. `CloseMenuOnScroll`
  owns that distance, and a film card's menu uses it too. The shell waits for the menu: it stays open until the menu has
  closed and its button has focus again, and then folds as R16 says. A finger's tap outside the menu closes it and does
  nothing else (`CloseMenuOnTapOutside`, shared the same way). A mouse's click outside closes it and goes on to what it
  presses, as before.

- Each list, menu and picker already marks the button that opens it with `aria-expanded`. The shell reads that, as the
  filter bar does for its own three lists today (`isRowHeld`). The Advanced filters button has the same attribute and
  doesn't count. The Language list and the genre picker count only while the advanced filters are open, since the list
  can stay marked open inside filters that have closed. Phone search's state is in `PhoneNavBar`, which tells the
  shell.
- One that opens while the shell is folding opens the shell again, as the filter bar's lists do today.
- On tablets and wide screens the filter bar is held as it is today: by its own three lists, and by keyboard focus in
  its row. The advanced filters don't hold it, whatever has focus in them (R20).
- A year or rating field holds it because an iPhone scrolls the page to show a tapped field above its keyboard, which
  would fold the shell and close the filters under the visitor's finger.
- On a phone focus on any other control doesn't hold the shell: it folds, and focus moves to the folded button (R18),
  which is the way back.
- The log dialog needn't keep the shell open, since the page can't scroll under it.

**R16.** It also opens:

- On a press of the folded button (R19).
- On a press of back to top, at once, before the page starts to move.

Opened by a press or by a change of window (R13), or left open when something in R15's list closes or focus leaves a
field there, it folds again only once the page moves 15px further down. So wherever search, the menu, a list or the
picker returns focus as it closes, that control still shows.

**R17.** Two movements of the page aren't the visitor's:

- **A move up that leaves the page at its very end.** When folding closes the advanced filters (R20), the page gets
  shorter, and at the end of a short list the browser pulls it up. A visitor's own scroll up leaves the page's end. The
  pull doesn't count as a turn upward, and the next scroll is measured from where it leaves the page. R14's distance
  still holds there. On a phone the pull always stops further down: with no films at all and the filters closed, Explore
  still scrolls 214px at 360×800, before the pill's room is added. In a wide window it can stop nearer, 193px at
  1280×800 with no films, and the filter bar then shows.
- **Movement while a dialog holds the page still.** On iPhones Chakra's dialogs pin the page, which reads as a jump to
  the top, and put it back as they close (`@zag-js/remove-scroll`, which marks the body with `data-scroll-lock`). The
  shell doesn't read this movement at all, though the pinned page reads as its top, and carries on from the position it
  had before. A window that changed size under the dialog, as a turned phone's does, can leave the page somewhere else,
  or too short to scroll, with no scroll to say so. So the shell, the top bar's surface (R5) and back to top (R26) look
  at the page's place once more as the dialog lets it go. If it has changed, the shell opens where R14 has it open near
  the top; otherwise it stays as it was, and measures the next scroll from there.

The filter bar on tablets and wide screens gets both rules with the shared code, and R16's 15px after a press of back
to top or once one of its three lists closes. So there, too, it no longer comes back by itself when closing the
advanced filters shortens a page at its end, unless that leaves the page less than 200px from its top.

**R18.** Hidden means hidden.

- Folded, the pill's links, the top bar and the filter bar are `inert` from the moment they start to hide until they
  start to show: out of the tab order, out of reach of a pointer and hidden from assistive technology.
- If focus is inside any of them as the shell folds, it moves to the folded button first, and they hide after.
- Nothing that returns focus late, as Chakra's lists do a frame after they close, can put it on a hidden control, since
  an `inert` control can't take focus.
- In every narrow window the pill's links are `inert` as well while the advanced filters are open and reach below the
  pill's top edge, as they do on a short phone (§ 6) or a short tablet window with large text. That is judged from the
  filter bar's measured height (R24) and the pill's place, again whenever either changes. The links come back as the
  filters start to close, like any hidden part that starts to show, or as soon as there is room. If the window shrinks
  while one of them has focus, that focus is let go, as it is when a window becomes wide (R19).

**R19.** Folded, the bar is one round button, as tall as the pill and with its surface, 12px in from the screen's left
and 12px above its foot, plus the safe-area inset.

- It shows the current page's filled icon, or a neutral one (`RiApps2Line`) on a page the bar doesn't hold.
- It is a button named "Show navigation", with `aria-expanded="false"`. It is there only while the shell is folded, and
  focus resting on it doesn't open the shell.
- Pressing it, by pointer, Enter or Space, opens the shell and moves focus to the current page's link, or to Home where
  the bar holds no current page. It follows no link.
- If a scroll opens the shell while the button has focus, or the window becomes a tablet's, focus moves the same way
  before the button goes. If the window becomes wide, the narrow bars go and focus with them, as it does today for a
  control of the narrow top bar.
- None of these focus moves scrolls the page.

**R20.** The advanced filters and a fold.

- Folding closes them, as scrolling down does today. In order: every edit in their year and rating fields not yet
  applied is dropped (`discardUnappliedEdits`, on `AdvancedFiltersPanelHandle`); focus moves to the folded button
  (R18); the filters close; the filter bar hides. A page that brings its filters open while the shell is folded, as
  Explore does on the way back from a film, has them closed too where it comes back scrolled down. One that starts at
  its top opens the shell, and its filters stay open.
- A year or rating field holds a phone's shell while it has focus (R15), so what a fold there can drop is an edit still
  waiting to apply once focus has left. A field left with an unfinished or out-of-range value corrects it and applies it
  as focus leaves (`YearSelector`, `RatingSelector`), before any fold.
- So a fold itself changes no filter, the shell stays folded (R17), and the fields show what they showed before the
  dropped edit when the filters are opened again. The order matters because applying a filter after the fold can reopen
  the panel and send the list to its top.
- On a phone an open Language list or genre picker keeps the filters open with the shell (R15).
- On tablets and wide screens the filters close on a scroll down as they do today.

**R21.** Motion. The pill narrows to the folded button as its left end moves to the button's place, and its links fade.
The top bar slides up out of the window, and the filter bar with it. All take 240 ms, `cubic-bezier(0.2, 0, 0, 1)`.
Opening reverses it. With reduced motion everything changes at once. The filter bar keeps this motion, and the change
at once, at every width.

In every narrow window the filter bar's hidden position is above the window, clear of the top bar's height as well as
its own. Today it hides behind the top bar, which a see-through bar would show.

### What clears the bars

**R22.** In a narrow window the footer has the bar's clearance added at its foot, inside its own surface, so its last
line scrolls clear of the pill. That room, and R23's, stay the same while the shell is folded, so the page doesn't
move.

**R23.** Everything in the page outside the shell, the footer included, takes a scroll margin, so a control reached by
Tab, or a scroll's target, comes to rest clear of the open bars with its focus ring:

- **At its top, at every width:** the top bar's height and 8px. On the catalog's pages, also the filter bar's height as
  drawn (R24).
- **At its foot:** 8px, and in a narrow window the bar's clearance too. While back to top shows there, also its height
  and the 12px under it, since it lies over the last button of a card at a row's end. A short window gives up that last
  part first, to keep 3rem between the margins for a control. With less, the browser can leave one behind the bars.

It is one rule on the page's content, reaching every element that can take focus or be a scroll's target, since an
element doesn't inherit a scroll margin. It takes the place of the margins set one by one today: `clearOfTheBar` and
`ringRoom` in `FilmDetail`, `FilmPanel`, `MovieCard`, `FilmSection`, `WatchlistSection` and `SignedInHome`, and
`layout-navbar` in `Watchlist`, `LibraryFilms` and `LegalDocument`. The targets of that last group come to rest at
least 8px below the bar rather than against it. One near the page's end stays lower, where the page stops scrolling.
Layers drawn over the page keep their own margins, `FilmPanel`'s `ringRoom` inside its pop-up included.
`keepFocusInView` reads a control's margins at both edges already, so it follows without a change. The rule leaves out
the development pages' section jumps, which work out their own position and aren't in the built site.

The limits:

- Where the room between the bars is too small for the control, as for a film's poster on a phone on its side, Tab
  never leaves it entirely hidden (WCAG 2.4.11). Which part shows is the browser's choice.
- Where a short window has given up back to top's room, the button can lie over a control at a row's end, and at a large
  text size can cover it.
- Where open advanced filters leave 16px or less between the filter bar and the pill, a control behind them can be
  entirely hidden, as it can be today. The Advanced filters button closes them and leaves the shell open. A scroll down
  past R14's distance, while nothing R15 names holds the shell, a focused year or rating field included, closes them and
  on a phone folds the shell, which leaves the folded button (R19).
- Firefox leaves a focused control where it is while enough of it is in the window, a bar over it or not, so part of it
  can stay under a bar: 15px of a 48px control, and at most 208px of a film's poster, 277px tall with its ring, as
  measured. None of the controls measured was entirely hidden.

**R24.** The filter bar's height is measured, not estimated.

- `CollapsibleSubNav` reports its height with its 1px border (`onHeightChange`, which leaves the border out today and
  which nothing uses).
- The page's top padding (`MovieCollectionLayout`) is that height, and never less than today's 52px for the closed row
  (`layout-subnav`). It follows the filters as they open and close, so its own transition goes. So does the 200px
  estimate, `subnav-advanced-drawer-height`: in the case § 6 measures, at 390px wide, the open filters end 564px down
  the window while the first film starts at 444px, under them.
- Hiding the filter bar doesn't change the padding. Closing the advanced filters does, in a fold too.
- Explore's grid measures its distance from the top of the page again whenever that padding changes
  (`VirtualizedMovieGrid`'s `scrollMargin`), so every row in view is drawn.

**R25.** Notices.

- **Routine notices** (`Toaster`), in a narrow window, sit 12px above the pill's open position, folded or not. While
  the back-to-top button shows, they sit 12px above its open position instead. Today they sit the footer's height token
  and `spacing-4` up (`bottomOffset`), 80px at the default text size. A window too short for its usual gap gives up the
  gap before a notice's top goes out of the window. Where the notices showing don't all fit, the newest stays whole and
  the oldest go off the top. If the newest is itself taller than the window, its top stays, with its title and Close,
  and its foot is cut off. Below `md` a notice has no least width, so large text wraps in it.
- **Beside the film page's open pop-up,** `noticeBottom` places them. In a narrow window it also counts the pill's open
  position, at the top bar's rank: a notice gives up its gap before it covers either bar, covers one bar before both,
  and covers a bar before the pop-up's button or controls. Both bars count where they sit when open, folded or not, the
  top bar by its height token as today, so a notice doesn't move with a fold. Beside a pop-up that holds the page, as
  the phone's sheet does, neither bar costs anything, as for the top bar today.
- **Priority notices** (`PriorityToaster`) stay where they are, under the top bar's place, folded or not.
- In a wide window only the two rules for a window too short are new: when the gap goes, and which notice stays.

**R26.** The back-to-top button (`BackToTopButton`) is 48px square in a narrow window and stays 24px from the right. It
sits 12px above the pill while the shell is open. While it is folded, the button drops level with the folded button,
centered on the same line, with R21's motion and timing. In a narrow window it isn't shown while the advanced filters
are open, since it would lie over their Collapse button (390×664 is one such window). It comes back as they close. In a
wide window it stays 24px from the corner.

**R27.** The bar stays where it is while a visitor types. It may be behind the on-screen keyboard; a field taking focus
neither moves nor hides it.

**R28.** Order and layers.

- The bar is a `nav` named "Main", as the wide bar's links are, placed after the footer. The folded button is inside
  it. The links are links, not tabs.
- From the back: the page, the footer, the pill, the filter bar, the top bar with its suggestions, then menus, sheets,
  dialogs and notices. So filters taller than a short screen cover the pill, not the pill their controls. The pill's
  level is a semantic token beside the others (`z-index.ts`). The back-to-top button keeps its level, above the pill.

### Where Home opens

**R34.** Home opens at its top, at every width, each time a visitor comes to it: from sign-in, a link, the bar or a
redirect. The browser's Back and Forward leave the page where they leave it today, and so does a press of Home's own
link while on Home, as Explore's does while no filter is set. The site's own "Back to Home" link is a link like the
others.

- The other four pages open at their top already, with one exception, which this work leaves alone: an empty Watchlist
  or Library that a visitor comes back to from a scrolled page can open at its end, where the window is too short for
  it, as on a phone on its side. Home keeps the place the page before it was scrolled to: its first screen is shorter
  than the page it takes over from, so the browser stops at its end, then goes back to the earlier place as the films
  load. R14 then folds the bars.
- `phone-bottom-bar.spec.ts` checks it at 360×640, from sign-in and from the bar's Home link on a film's page scrolled
  down, in each frame from the first that Home draws. A component test covers a visit, a press of Home's own link, and
  Back.

### Tests and documents

**R29.** The phone shell's specs, `phone-width.spec.ts` and the five split from it, check the shell at 360×800, in
Chromium:

- Both bars fit, signed out and signed in; each link, its name and its current mark; a signed-out press on Watchlist
  leading to sign-in and, after signing in, back.
- Signed in, Log opens the dialog, and closing it returns focus to Log.
- A scroll down folds the shell, the top bar out of the window with it, and a scroll up, the page's top and the folded
  button each open it and bring the top bar back. Search, each of the three lists, the Language list and the genre
  picker keep it open. The account menu closes on a scroll, with focus on its button and the button in view.
- While it is folded, Tab skips the hidden parts, and a hidden control can't take focus, even from a component
  returning it late. Focus inside the hidden parts moves to the folded button as the shell folds, from the filter row's
  keyboard focus too.
- At the end of a list, folding with the advanced filters open leaves the shell folded, and the grid draws every row in
  view.
- A year field and a rating field each keep the shell and the filters open while a visitor types in them. The edit
  applies, and the shell folds once focus has left.
- Tab and Shift+Tab bring a control that fits between the bars clear of both with its ring. In a short window, one too
  tall for the room is partly in it. Focus entering the top bar doesn't scroll the page.
- At the page's end the footer's last line is clear of the pill. A routine notice, a priority notice and the
  back-to-top button sit where R25 and R26 place them, with the shell open and folded.
- At 375×553, with the advanced filters opened by the address, Shift+Tab from the start of the page passes over the
  pill's links. Closed with the Advanced filters button, the filters leave the links able to take focus again. At
  390×664, with room for both, the links take focus while the filters are open.
- At 390×664, scrolled down with the shell open, opening the advanced filters takes the back-to-top button away, a
  press on Collapse closes them, and the button comes back.
- On a phone on its side (844×390), the shell folds and the folded button is 12px from the left. On a tablet
  (800×1024), it doesn't fold.
- With the filter bar slid away at 800×1024, shortening the window to 800×390 brings it back, and both bars stay open.
  Lengthening a folded one to 800×1024 opens the shell.
- At 320px wide, and with 20px and 24px default text, both bars fit the screen, every control on them is at least 24px,
  and its focus ring shows whole. The bottom bar's links and the search field are checked at 32px too.
- Turned from 844×390 to 390×844 under the log dialog, an empty History too short to scroll has the shell open and its
  top bar solid as the dialog closes. At 800×700, shortened to 800×390 under it, Explore keeps the shell open and focus
  on Log until the page moves 15px down.
- At 800×480 with 24px text, the open advanced filters put the pill's links out of reach, as at 375×553.
- A card's last action, brought under back to top and then reached by Tab, stops clear of it, at four narrow sizes.
- With back to top showing, a film's buttons rest between the bars as Tab and Shift+Tab reach them at 320×256, which is
  what a 1280×1024 window gives a page at 400% zoom, and at 800×300 with 24px text.
- A routine notice shows whole, its Close button included, at 640×240 with 24px text and at 320×680 with 20px. Of more
  notices than fit, the newest shows whole at 640×300 and at 1280×300.

**R30.** Other browser specs follow the shell:

- Those that open the drawer to reach Log use the top bar's Log: `field-text.spec.ts`, `film-picker.spec.ts` and
  `tracking-journey.spec.ts`, whose touch run also navigates by the bar and expects focus back on Log.
- In a narrow window, a check that a control in the page can be seen or reached measures against the open bars, not the
  window's edges. The known places: `expectSettledBelowTheBar` (`settled-focus.ts`), used by `movie-detail.spec.ts` and
  `rating-selection.spec.ts` among others; `expectInsideViewport` in `phone-width.spec.ts`, for the film page's button;
  and `legal-pages.spec.ts`, whose section headings now rest at least 8px below the bar. Such a check takes the top
  bar's foot from its height token (`layout-navbar`), not from the header's measured box, which a fold moves out of the
  window. `expectSettledBelowTheBar` measures the box today. Where a spec also runs in Firefox, it allows for R23's
  third limit, as `card-layout.spec.ts` does for a poster.
- `rating-selection.spec.ts` works out where notices belong from the footer's height token and `spacing-4`
  (`noticeFootInset`) and from the order of what they give up (`givenUp`). Both take R25's values. Its checks at
  800×460, 844×390 and 800×300 measure the header as the page scrolls, and take the height token too.
- `movie-detail.spec.ts` checks that at 390×844 the film page's "Mark, rate or log" button ends inside the first
  screen, 844px down. It now has to end by 764px, clear of the open bar with its ring. For this check the full test
  film (`fullMovieDetail`) is cut from three directors to one, so its button ends at 721.5px, still lower than on any
  of the 40 real films in § 6.
- Every other spec that runs in a narrow window is read for the same assumptions: that the top bar can be used after a
  scroll, and that the window's foot is clear.

**R31.** Component tests cover the shared scroll rule (R14, R16, R17), each thing that keeps the shell open (R15), the
folded button's press, icon and focus (R19), the hidden and covered parts carrying `inert` (R18), the order of a fold
(R20) and the waiting edit it drops, the bar's links signed in and out, Log's return of focus (R10), the notices' places
with both bars (R25), and the filter bar's reported height and hidden position. `NavDrawer.test.tsx` goes, and the
drawer's parts of `PhoneNavBar.test.tsx` and `NavBar.test.tsx`.

**R32.** Documents that describe the drawer, the phone row or the values this changes are updated: the layout tokens
strategy (the phone row, its open and closed state, the layers, the removed estimate); the color tokens strategy
(`bar-surface`, and the bars' exceptions to the 48px minimum); the testing strategy, `QUICK-REFERENCE.md` and
`TECHNICAL-OVERVIEW.md` (what the phone spec covers, and the phone menu's links); and
`plan-user-movie-data-features.md` (History's links).

**R33.** A hand check before merge, on a build of the branch:

- **On an iPhone,** in Safari: both bars as Safari's toolbars come and go, over a bright and a dark poster; with the top
  bar blurred and then solid, whether Safari colors the status area to match it; the keyboard, with the page scrolled,
  in the advanced filters' year and rating fields; Log closing with the page scrolled; the places that move focus
  without scrolling (`preventScroll`), near either bar, but for two that § 6 names; page zoom; a long page's scrolling;
  and with VoiceOver, where its cursor goes when the shell folds from under it and whether folding gets in the way of
  reaching the pages.
- **On Android's emulator,** with a Google Play image, in Chrome: its toolbar, the keyboard in the same fields, the
  gesture area, Log closing with the page scrolled, the places that move focus without scrolling, near either bar, and
  the same questions with TalkBack.

What a result can change is in § 6.

## 5. Non-Goals

- **Explore's filters laid out for a phone.** The filter row still runs off a phone's edges and the open filters still
  take most of its screen; both are later work. This work changes where the filter bar hides in a narrow window and
  what keeps it showing on a phone. At every width it changes the room measured for it, its motion (R21) and two
  details of its scroll rule (R16, R17).
- **The notices' wording,** where they sit in a wide window but for one too short for them (R25), and reaching a
  notice's action from inside a dialog.
- **The wide bar's look, links and Log button,** but for its search field at a large text size (R11).
- **The wordmark and logo.** The top bar keeps today's.
- **New pages,** such as one gathering the personal pages, or a search page.
- **Search as a full screen or a dialog on phones,** or animating its opening.
- **Edge-to-edge layout** (`viewport-fit=cover`).
- **A setting to keep the bar open** (D9).
- **New items in the account menu.**
- **Carrying the return page through the mailed verification and reset links** (`get_email_confirmation_url`,
  `build_headless_frontend_urls`). A signed-out visitor who follows one loses the page they asked for, as today.
- **The film page's layout.**

## 6. Technical Considerations

**Explore's grid changes in two other places.** Both touch `VirtualizedMovieGrid`:

- A fix stops its automatic paging after the server refuses a page, and puts the error and its Retry at the grid's
  foot. It merges first, and R24's change to the grid starts from a `main` that has it. Nothing else here waits for it.
- The pages for people split the grid's measuring and drawing into a component Explore shares, which also has to
  measure its distance from the page's top again when something above it changes height. Whichever merges second uses
  the first's measurement. R23's margins then serve those pages too.

**The film page's first screen was measured** on 40 real films, signed out, 390px wide. The "Mark, rate or log" button
is 48px tall and ends between 517.5px and 715.5px down, whatever the window's height. To clear the open bar with its
ring, it has to end 80px above the window's foot.

- In a window 844px tall, all 40 clear it.
- In a window 664px tall, an iPhone's in Safari with its toolbars showing, 7 clear it. On 21 more the button, in the
  window today, is partly or wholly behind the bar until the visitor scrolls. On the other 12 it is below the window
  today.
- A scroll of 68px for the middle film, and 132px at most, brings it clear there. The bars fold 64px down, before it
  is, and the folded button leaves it clear as well: that is 12px to 72px across, and "Mark, rate or log" starts 106px
  across. Measured again on 24 films with the bars folding there, the same scroll cleared it on all of them.

That is accepted (D15).

**The open filters were measured** in Chromium, on All films with no filter set, at the default text size. With the top
bar, they end 564px down in windows 360px to 390px wide, and 309px down in windows 640px wide and up. Some choices add
a line, as an NC-17 certificate or another release window does, so these are examples, not heights to build or test
against.

- In a 360×800 window the pill's top is at 728px, which leaves 164px between them, less than a film's poster (235px at
  that width): R23's first limit.
- On its side, an iPhone's window in Safari is about 750×340. The pill is 268px to 328px down there, all but its last
  19px behind the filters. At 844×390 the filters end 9px above it. Upright, in a 375×553 window, they run past the
  window's foot and hide all of it. All three are R23's second limit. Where the filters cover the pill, its links are
  `inert` (R18).

Fitting the filters to a phone is later work (§ 5), and would lift the second limit.

**Folding on a phone on its side.** Both bars together take 137px of a window about 340px tall. Folding gives most of
it back.

**What the hand check can change** (R33):

- If folding gets in a screen reader's way, D9's decision against a setting reopens.
- If a browser scrolling a tapped filter field clear of the keyboard folds the shell, and so closes the filters, a
  field in the filter bar keeps the shell open while it has focus.
- If Safari matches the status area to a solid top bar but not to the blurred one, the top bar is solid while the page
  is at its top (R5), and the small difference while it is scrolled stands.
  WebKit bug 319479, still open, reports this with `viewport-fit=cover`, which the site doesn't set.
- If Safari leaves a control behind a bar when focus reaches it by Tab, `keepFocusInView` brings it out, as it does on
  the film page. In Chromium and in Playwright's WebKit, a control reached by Tab in either direction stops at the
  scroll margin. Firefox does as R23's third limit says.

**Accepted without a check.** No keyboard is to hand for the iPhone, so Tab past both bars was tried only in Chromium
and in Playwright's WebKit, as above. Two focus moves came with `main` after the iPhone's check and were tried on
Android's emulator alone: a film section's Retry going, and a film row's arrow going out of reach. Film rows show arrows
from 768px, wider than an iPhone's window in Safari on its side, and a heading taking focus as another part goes, as
Retry's does, passed there. No real Android phone is available, so how smoothly one scrolls under two blurred bars is
unknown; Firefox on Android has had slow scrolling with them (Mozilla bug 1732817). The solid surface is there to fall
back to. Whether visitors read the five icons as the pages they stand for is untested; each link has its page's name.

**No stored state.** The shell's state is in memory, so the privacy policy doesn't change.

**Size.** About 3,000 to 4,000 changed lines, from the parts and not measured. It is one change: the two bars, the
state they share and what has to clear them don't work apart.

## 7. Design Considerations

- **Tokens.** Colors, type and spacing come from semantic tokens in both color modes; the sizes this PRD names are the
  exceptions. Four tokens are new: `bar-surface` (R5), the pill's layer (R28), and its height and its clearance (R4,
  R22), which ADR-007 makes layout tokens, beside the top bar's.
- **Touch targets.** 48px by 48px, the project's minimum, except where R4 and R9 let them narrow to 24px, where the top
  bar's height caps them (R8), and for the search field's own button (R11).
- **Focus.** Every control on the bars has the app's focus ring, held to 3:1 (R6), but the search field, which shows
  focus by its border (R11).
- **The design study** for the bars is outside this repository; where it differs, this PRD holds.

## 8. Design Decisions

- **D1: five pages in the bar; search, Log and the account at the top** (R1, R7), over Log in the bar's center, which
  sends History to a menu and puts an action among pages; over leaving Home out; over one tab gathering the personal
  pages, which needs a page that doesn't exist; and over search as a tab, which needs a search page. _ADR:_ ADR-068.
- **D2: the same bar signed out** (R2), over Home and Explore alone, which changes the bar's shape at sign-in, and over
  Sign in in the bar, an action among pages. _ADR:_ ADR-068.
- **D3: one narrow shell, below `lg`** (R3), over keeping the drawer from 768px to 1023px, or adding a side rail there:
  each is a second shell to keep. _ADR:_ ADR-068.
- **D4: a floating pill of icons alone** (R1, R4), over a strip against the screen's foot, and over labels under the
  icons, which Material and Apple advise and which make the bar taller. Each link has its page's name. Library is a
  stack, since the eye is the Watched mark on cards. _ADR:_ ADR-068.
- **D5: one see-through surface, its opacity set for each palette and mode** (R5, R6), over one opacity for all, which
  at 90% is nearly solid everywhere for the sake of one palette, and over drawing the current page's icon in
  `foreground`, which allows 83% for all but loses its accent. Over a solid surface, which doesn't read as floating.
  The wordmark's and Sign in's text joins the checks. _ADR:_ ADR-068 for the surface; the values are `none`, tactical.
- **D6: the bar folds to one button on scroll down** (R12 to R14, R19), over always showing, which covers the most, and
  over hiding outright, which leaves no navigation in view. _ADR:_ ADR-068.
- **D7: the top bar slides away as the bar folds, the filter bar with it** (R12, R21), by one rule, over the top bar
  staying. The filter bar alone could later stay pinned at the screen's top by leaving it out of the shell and changing
  its hidden position. _ADR:_ ADR-068.
- **D8: what a fold hides is `inert`, with the button as the way back** (R15, R18, R19), over hiding it from sight only
  and opening the shell when focus lands on it, which needs to know what moved focus, and a page can't always see that.
  A phone's filter bar therefore no longer stays for keyboard focus, as it does on `main`, where nothing else brings it
  back, except in a year or rating field, whose on-screen keyboard makes the page scroll (R15). A fold first drops an
  edit still waiting to apply (R20), over letting it apply afterwards, which could reopen the filters and send the list
  to its top. _ADR:_ ADR-068.
- **D9: no setting to keep the bar open** (§ 5), since the full bar is one press away and a stored choice adds a
  browser-storage key the privacy policy would have to describe. _ADR:_ ADR-068.
- **D10: folding on phones only, a phone on its side included** (R13, R19), over folding on tablets, which have the
  room. A change of window either way opens the whole shell, over folding the bars to match a filter bar already away,
  which would move focus without a scroll. The folded button is always 12px from the screen's left. At the pill's own
  left end, which is centered in a window wider than 464px, it would sit in the middle of the page. _ADR:_ ADR-068.
- **D11: one scroll rule, shared with the filter bar** (R14, R16, R17), over a second copy for the shell, which would
  drift from it. Its additions (R16, R17) reach the filter bar at every width. A move up that ends at the page's end is
  told apart by where it ends, over timing the filters' closing animation. A phone's bars fold 64px down, over the
  filter bar's 200px, which felt late on an iPhone. _ADR:_ `none`, tactical.
- **D12: the shell reads `aria-expanded`** (R15), over each list, menu and picker reporting to it, five more
  connections for something the page already states. _ADR:_ `none`, tactical.
- **D13: the page keeps room for the open bars, folded or not** (R22, R23), over room that follows the fold, which
  would move the page. Past the footer's own room it is scroll margins on the page's content, over scroll padding on
  the document. The top bar is `sticky`, inside the area scroll padding keeps clear, so focus entering its own controls
  would scroll the page: in Chromium, from 1500px to 1116px. One rule for all content replaces margins set one by one,
  which missed the filter bar's height everywhere. _ADR:_ ADR-068.
- **D14: the filter bar's height measured** (R24), over a larger estimate, which is wrong at some width whatever it is:
  as measured in § 6 the open filters are 244px tall at 640px wide and 499px at 390px, and some choices add a line.
  _ADR:_ `none`, tactical.
- **D15: the film page keeps its layout** (R30, § 6), over taking height from it. In an iPhone's Safari window, 48px
  less, as from a shorter still, would clear the bar on 19 of the 40 films measured in place of 7, and 72px less, a
  line of the overview as well, on 26. A short scroll brings the button out on all of them. _ADR:_ `none`; it changes
  nothing.
- **D16: notices keep clear of the open bar, folded or not, and back to top moves with the bar** (R25, R26), over
  notices that move as the bar folds, and over a back-to-top button left hanging above a folded one. The page keeps room
  for the button while it shows and the window has the height (R23), over leaving it on top of what Tab reaches. Beside
  a pop-up both bars have one rank, over a separate one for the pill, since both are navigation hidden for a moment.
  _ADR:_ ADR-068 for what keeps clear of the bar and what moves with it; the distances and the rank are `none`,
  tactical.
- **D17: Log returns focus to its own button** (R10), as the wide bar's does. _ADR:_ ADR-068.
- **D18: the pen alone for Log** (R7), over the wide bar's plus, which reads as "add", and over the underlined pen the
  cards use, which sits low beside the search icon. _ADR:_ `none`, tactical.
- **D19: the bar as a landmark after the footer, links not tabs, and on the sign-in pages too** (R3, R28), so its order
  matches where it is drawn and a visitor can leave a sign-in page. _ADR:_ ADR-068.
- **D20: the pill under the filter bar** (R28), over the pill on top, which would cover and take the presses meant for
  the last filters on a short screen. For the same reason the back-to-top button isn't shown while the filters are open
  (R26), over stacking it under them, where it could take focus unseen. Where the filters cover the pill its links are
  `inert` (R18), over leaving them to take focus unseen, which one Shift+Tab does when the filters open by themselves.
  They do that when the address carries advanced filters, unless the tab still remembers the visitor closing them by
  button for the same filters (`useMovieCollectionState`, `advancedPanelOverride`). It is also over closing the filters
  as focus reaches a link, which comes after a field left behind may have applied its edit and contradicts an open
  list's hold (R15), and over hiding the pill whenever the filters are open, which takes it away where there is room
  for both. _ADR:_ ADR-068 for the covered links; otherwise `none`, tactical.
- **D21: the filter bar hides above the window in every narrow window** (R21), over behind the top bar, as today, where
  a see-through bar would show it. _ADR:_ `none`, tactical.
- **D22: Android checked on an emulator** (R33, § 6), over a rented real phone, and over Chromium's phone emulation
  alone, which has no moving toolbar, keyboard or TalkBack. How smoothly a real Android phone scrolls stays unchecked.
  _ADR:_ `none`, a one-time check.
- **D23: the top bar stays 65px and full width, restyled** (R5, R7 to R9), over a floating pill of its own, which moves
  the edge the filter bar and the priority notices measure from. Its controls narrow before anything is dropped but the
  wordmark's text. _ADR:_ ADR-068.
- **D24: phone search unchanged but for a solid bar, a 48px Close button and a field that stays inside the bar at large
  text** (R11), the solid bar since its field's border falls to 2.21:1 on a bar at 90%. The wide bar's field is the same
  component and takes the same limit. _ADR:_ ADR-068 restates the search in the row; ADR-053 covers the
  suggestions.
- **D25: the bar still while typing** (R27), over hiding it when a field takes focus, which moves the page's foot as
  the keyboard opens. _ADR:_ `none`; it meets none of the criteria.
- **D26: the tests** (R29 to R31). _ADR:_ ADR-068 for what the phone spec covers, which ADR-044 set; otherwise `none`,
  since the rest follows the testing strategy as it stands.
- **D27: Home opens at its top on each visit** (R34), over the shell telling the browser's return to an earlier place
  from a visitor's scroll, which would leave Home open partway down with its bars showing, and over one rule for every
  page, which the lists that restore their own place would have to be left out of. _ADR:_ `none`, tactical.
- **D28: the top bar solid at the page's top, in every browser** (R5), over solid in Safari alone, which would lose the
  blur there while posters pass behind the bar, and over see-through throughout, which leaves a strip of another color
  above it on the first screen of every page. _ADR:_ ADR-068 for the surface.
- **D29: the account menu closes on a scroll** (R15), over holding the shell open around it, which leaves the menu over
  a page the visitor has moved on to. It holds one choice and nothing typed, so closing it loses nothing, and a film
  card's menu closes the same way. The filters' lists stay, since they are part of the filter bar and scroll themselves.
  A finger's tap outside only closes the menu, over letting the tap go on to what is under it: a tap is how a touch
  visitor puts a menu away, and one meant for that would open a page. That costs a second tap when the bar's link was
  what they wanted. _ADR:_ ADR-068 for both.

**ADR this work delivers:** ADR-068, "Navigate phones and tablets from a bottom bar that folds". It supersedes in part:

- **ADR-044:** the narrow row's contents, the drawer and the phone spec's drawer checks; in narrow windows, the accent
  underline on the current link; and Home having no navigation entry of its own.
- **ADR-048:** the drawer's "Log a film".
- **ADR-056:** the phone menu's links.

## 9. Success Criteria

### Implemented

1. **One tap to each page.** At 360×800, signed in and signed out, each of the five links is on the screen, at least
   48px by 48px, and opens its page, or signed out, sign-in and then that page for the personal ones. The page's own
   link has `aria-current="page"`, and none has it on a film's page. (R1 to R4)
2. `[~]` _Replaced by criterion 26 (amendment of 2026-12-22, independent review)._ **The drawer is gone.** No Open menu
   button at any width, and no `NavDrawer` in the code. From 1024px the wide bar's specs pass unchanged. (R3)
3. **Log.** Signed in, one press on the top bar's Log opens the dialog, and closing it returns focus there, with the
   page scrolled too. Signed out there is no Log. (R7, R10)
4. `[~]` _Replaced by criterion 19 (amendment of 2026-12-22, filter fields)._ **Folding.** At 360×800, a scroll down
   past 200px folds the shell to one button wherever focus is; a scroll up of 15px, the page's top, back to top and a
   press on the button each open it. Each thing R15 lists keeps it open. It folds at 844×390 and not at 800×1024. (R12
   to R16)
5. **Nothing hidden is reachable.** While folded, Tab from the page reaches no control of the pill's links, the top bar
   or the filter bar, and a script's `focus()` on one leaves focus where it was. Focus inside them moves to the folded
   button as they hide. After the button is pressed, focus is on the current page's link, or Home's. At 375×553, with
   the advanced filters open over the pill, its links can't take focus. (R18, R19)
6. **The state holds.** A fold at the end of a list with the advanced filters open stays folded, with every row in view
   drawn. Component tests show a held page's jump and return changing nothing. (R17, R24)
7. `[~]` _Replaced by criterion 20 (amendment of 2026-12-22, filter fields)._ **Unapplied edits.** A fold during an edit
   in a year or a rating field, valid or not, changes neither the address nor the results, and the fields show their
   earlier values when reopened. (R20)
8. **Clear of the bars.** At 390×680 and 800×680, controls reached by Tab and Shift+Tab, one near each end of the page
   included, rest between the open bars with their rings, in Chromium. On Explore they rest below the filter bar as
   well. A control taller than the room is partly in it. Focus entering the top bar leaves the page where it is. (R23)
9. **The page's foot and the first film.** The footer's last line can be scrolled above the pill. With the advanced
   filters open at 390px wide, the first film starts below them. (R22, R24)
10. **Notices and back to top.** At 360×800 a routine notice ends 12px above the open pill, or above the back-to-top
    button while that shows. `rating-selection.spec.ts` finds no better place for a notice beside the pop-up with both
    bars counted. Folded, the back-to-top button is level with the folded button, and with the advanced filters open it
    isn't shown. (R25, R26)
11. **Contrast.** The contrast check passes R6's pairs over black, over white and solid, in all ten palettes and modes,
    and fails if any `bar-surface` value is lowered by 5 points. (R5, R6)
12. **Large text and small screens.** At 320px wide, at 20px and 24px default text, and at 200% zoom of a 1280px
    window, neither bar runs off the screen, and every control on them is at least 24px by 24px and named. (R4, R9)
13. **Fallbacks.** With reduced motion the shell changes with no animation. With reduced transparency, or while phone
    search is open, the bar concerned is solid. (R5, R21)
14. **Accessibility scans.** The browser specs' scans pass, open and folded, with no new baseline entry.
15. **Documents.** ADR-068 is accepted, and the status lines of ADR-044, ADR-048 and ADR-056 name what it replaces. A
    search of the current strategies and reference documents finds no passage still describing the drawer or the phone
    menu. It leaves out the ADRs and the archive, which keep their text. (R32)
16. `[~]` _Replaced by criterion 23 (amendment of 2026-12-22, no keyboard)._ **The hand check.** R33's list is done on
    an iPhone and on Android's emulator, each result is recorded, and anything § 6 says it changes is settled. (R33)
18. **Home opens at its top.** At 360×640, after signing in from a sign-in page scrolled down, and after a press of the
    bar's Home link on a film's page scrolled down, Home is at its top with the bars open, and stays there as its films
    load. (R34)

19. `[~]` _Replaced by criterion 21 (amendment of 2026-12-22, folding sooner)._ **Folding, with a filter field held.**
    At 360×800, a scroll down past 200px folds the shell to one button wherever focus is, but for a year or a rating
    field, which keeps it and the filters open until focus leaves. A scroll up of 15px, the page's top, back to top and
    a press on the button each open it. Each thing R15 lists keeps it open. It folds at 844×390 and not at 800×1024.
    (R12 to R16)
20. **Unapplied edits.** Component tests show that a fold just after focus leaves a year or a rating field, before its
    edit is applied, changes neither the address nor the results, and the field shows its earlier value when reopened.
    (R20)
21. **Folding, sooner.** At 360×800, a scroll down past 64px folds the shell to one button wherever focus is, but for a
    year or a rating field, which keeps it and the filters open until focus leaves. A scroll up of 15px, the page's top,
    back to top and a press on the button each open it. Each thing R15 lists keeps it open. It folds at 844×390 and not
    at 800×1024, where the filter bar alone still hides, past 200px. (R12 to R16)
23. **The hand check, with no keyboard on the iPhone.** R33's list is done on an iPhone, by touch and with VoiceOver, and
    on Android's emulator, each result is recorded, and anything § 6 says it changes is settled. (R33)
24. **The top bar at the page's top.** At 360×800 the top bar is solid at the page's top, see-through once the page has
    scrolled, and solid again back at the top. The bottom bar is see-through throughout. (R5)
25. **The account menu.** At 360×800 a scroll closes the open account menu, focus returns to its button, and the bars
    stay for 15px more. A finger's tap outside it closes it and follows no link under the finger. (R15, R16)
26. **The drawer is gone, and the wide bar kept.** No Open menu button at any width, and no `NavDrawer` in the code.
    From 1024px the wide bar's specs pass, changed only to wait until the account menu has opened before they press in
    it. (R3, R15)

### Proven live

17. `[~]` _Replaced by criterion 22 (amendment of 2026-12-22, folding sooner)._ **On staging after the merge,** on a
    phone: the bar opens each page; the shell folds and comes back on Explore with real posters behind it; Log opens and
    closes; and on a real film's page a short scroll brings "Mark, rate or log" clear of the open bar. (R1, R7, R14)
22. **On staging after the merge, folding sooner,** on a phone: the bar opens each page; the shell folds and comes back
    on Explore with real posters behind it; Log opens and closes; and on a real film's page a short scroll brings "Mark,
    rate or log" clear of the bar, open or folded. (R1, R7, R14)

## 10. Open Questions

None.

## Amendments

- **2026-12-22,** during implementation, on the Owner's approval: R34, D27 and criterion 18 have Home open at its top
  on each visit. The bar's room in the footer (R22) makes the first screen of Home taller than a phone's window, which
  lets the browser go back to the sign-in page's place after signing in, and that folds the bars. Home reached by a
  link from a scrolled page kept that page's place before this work too, and the bar's Home link makes that a common
  way in. D27's disposition is `none`, tactical. The numbered criteria before it are unchanged.
- **2026-12-22,** from the iPhone check, by the remedy § 6 sets for it: a year or rating field keeps the shell open
  while it has focus (R15, R16). In Safari a tap on one closed the filters, from the page's top too. A fold can no
  longer come in the middle of an edit, so criteria 19 and 20 replace 4 and 7. No decision changes its disposition.
- **2026-12-22,** from the iPhone check, on the Owner's word after trying it there: a phone's bars fold 64px down the
  page in place of 200px (R14, D11), which felt late. The filter bar on tablets and wide screens keeps 200px. The open
  advanced filters close with the bars, so on a phone they close that much sooner too. A film page's short scroll to
  "Mark, rate or log" can now fold the bars on the way (§ 6), so criteria 21 and 22 replace 19 and 17. D11's disposition
  stays `none`.
- **2026-12-22,** on the Owner's word: the iPhone's hand check drops what needs a keyboard, since none is to hand (R33,
  § 6). Criterion 23 replaces 16. No decision changes.
- **2026-12-22,** from the iPhone check, on the Owner's word after trying it there: the top bar is solid while the page
  is at its top (R5, D28, criterion 24). Safari paints the area behind the clock one flat color, which matches the solid
  bar exactly and the see-through one only nearly. § 6 had the bar solid in Safari throughout; this keeps the blur once
  the page scrolls. D28 is recorded in ADR-068. The criteria before 24 are unchanged.
- **2026-12-22,** from the iPhone check, on the Owner's word after trying it there: a scroll closes the account menu, in
  place of the menu holding the shell open, and so does a finger's tap outside it, which then does nothing else (R15,
  R29, D29, criterion 25). D29 is recorded in ADR-068. Criterion 21 stands, with the account menu no longer among the
  things R15 lists.
- **2026-12-22,** from an independent review of the amendments above, on the Owner's approval of each correction. None
  changes how the site behaves. R20, R23, R29 and D8 now follow from a focused field holding the shell. Goal 2, R3, R15
  and D29 say what the account menu does at every width, and to a tap outside it. R34 says where another page can open
  away from its top. R33 and § 6 name two focus moves not checked on an iPhone. Criterion 26 replaces 2, since two of
  the wide bar's specs now wait for that menu. The phone spec had grown to 1,588 lines and is now six (R29, D26). D29's
  tap is recorded in ADR-068, and no other disposition changes.
- **2026-12-22,** from the criteria's independent check, on the Owner's approval: R23's limit for Firefox gives what was
  measured there, which is more of a tall poster than it said. R20 says what its rule means for a page reached while the
  shell is folded, where the filters had come back open: they close where the page comes back scrolled down, and stay
  open where it starts at its top. No criterion and no decision changes.
- **2026-12-23,** from the code review, on the Owner's approval of each correction. A window that changes size under a
  dialog no longer leaves the shell folded, or the top bar see-through, where the page ends up at its top (R17). Focus
  stops clear of back to top (R23, D16). The pill's links are out of reach behind open filters on tablets as well as
  phones, as goal 4 already asked (R18). Large text no longer cuts off a focus ring, the search field or a notice (R4,
  R8, R11, R25). The contrast check allows for a browser's rounding, which makes two light surfaces one point more solid
  (R5, R6). Log's pen is the size it was seen and approved at on the iPhone, 20px and not 22px, and the account button
  has a name while the profile loads (R7). R29 lists the checks. No criterion changes, and no decision changes its
  disposition; ADR-068 says what D16 and R18 now do.
- **2026-12-23,** from the check of those corrections, on the Owner's approval of each. The room for back to top was too
  much for a short window, where Tab could leave a control behind the top bars. It now gives way first (R23). Of more
  notices than fit, the newest stays in view, where it was the oldest (R25). R4 gave the pill's height by its links',
  which are lower at large text. R25, § 5 and D24 now name the two limits that hold in a wide window too, for notices in
  a short one and for the search field at large text. R29 lists the checks. No criterion changes, and no decision
  changes its disposition.
- **2026-12-23,** from the check of those, on the Owner's approval. Wording only: R3 names the wide search field's
  limit, D16 the short window's, and R25 says what shows of a notice taller than its window.
