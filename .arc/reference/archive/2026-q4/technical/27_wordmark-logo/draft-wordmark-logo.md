# Draft: Wordmark and Logo

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-22

**Purpose:** Give CineXplorer a name and mark of its own, drawn for it, in place of a stock camera image beside plain
text, and use them in the top bars, the browser tab, a phone's home screen, shared links and the repository's front
page.

---

## Problem / Motivation

`Wordmark` shows a stock film camera, `icons8-movie-64.webp`, beside "CineXplorer" in the site's bold body type. The
image is dark slate with a white block, so in dark mode most of it fades into the bar, and Icons8's license asks for a
credit on every page that uses it, which `Footer` carries.

Nothing else carries a mark at all. `index.html` names an icon, `/vite.svg`, that isn't in the repository, so the
browser tab has none, and a shared link has no picture. Each of those needs a mark that belongs to the site, holds at
16px and needs no credit, and they are wanted before launch.

## Alternatives

**The idea behind the mark.** Seven directions were drawn at their real sizes: 48px and 28px in the bars, 16px in a tab.

- **A projector's beam (chosen).** One arm of the X is a beam, narrow at the foot and wide at the top. It works inside
  the full name and in a CX on its own, so the bar needs only one of them at a time.
- **A plain joined CX.** The X's left arms finish the C. The cleanest logo, but inside the full name nothing sets the C
  and X apart. Its joined shape is kept as the base of the chosen mark.
- **Film strip in the letters.** Its sprocket holes close up at 28px, and it looks dated.
- **Red, green and blue printed out of line,** as on worn VHS tape. The most character, but at small sizes it reads as
  blur. Its colors are kept, inside the beam.
- **A tape slip, a reel-change dot on the i, and a screen with seats.** The first looks like a fault at 16px, few people
  would know the second, and the third could be any film site.

**The beam's color.**

- **Three colors, always (chosen).** Light goes in at the foot in the text color and leaves past the crossing in red,
  green and blue. It is the same drawing in every place, phones and shared pictures included.
- **The palette's accent at rest, the three colors under the pointer.** It ties the name to the bar's other accents, but
  a phone has no pointer, so the site would have two versions of its own logo.
- **One color at rest, the three colors under the pointer.** The quietest, with the same fault.

**The lettering.**

- **Drawn from the mark (chosen).** Every curve is a true circle, as in the mark's C, all letters share one stroke, and
  the C, e and r end on the same slant.
- **A ready-made font.** Outfit came closest of twelve; Space Grotesk, the site's heading font, has a narrow, squared C
  unlike the mark's round one. Any of them would also need its X redrawn.

## Decisions

This is one concern: one drawing and the places it appears. None of the parts would stand as separate work, and the
forecast is about 350 changed lines besides the drawings.

### D1. The name, and the CX that stands in for it

The site's name is a drawing of "CineXplorer" with the beam in its X. The mark is a joined CX with the same X. They
never appear side by side: the name is used where it fits, and the mark where it doesn't. Both are given in full under
[The Drawings](#the-drawings), which are the drawings of record.

_ADR: new. It records the mark's idea, its fixed colors and their contrast exception, when the CX stands in, and where
the beam may be extended._

### D2. The colors

The letters take the text color, `foreground`. The beam's three stripes take three new tokens, the same in all five
palettes, one set for each mode:

| Token        | Dark mode | Light mode |
| ------------ | --------- | ---------- |
| `beam-red`   | `#FF5449` | `#BB2F24`  |
| `beam-green` | `#3CCB7A` | `#177242`  |
| `beam-blue`  | `#5A97FF` | `#2A5EC9`  |

They belong with the other tokens that don't come from a palette: `ExtensionTokens` and `createExtensions` in
`extensions.ts`, then `UnifiedTheme` and each palette's adapter, as `imdb-gold` does. `Wordmark` fills the stripes with
these tokens, never with their values. A test reads the fills it paints in both drawings and both modes, since the
contrast check sees only the tokens. `CineXplorerExtensionsSection` on the theme debug page shows the three as well.

**Contrast.** On the solid bar (`layer-01`) every stripe measures at least 4.6:1 in every palette and mode, and the
contrast check gains those pairs at its 3:1 threshold. The phone's frosted bar is different. In light mode the stripes
hold 3:1 over black and over white. In dark mode, with something pure white behind the bar, red and blue fall below it
in Marquee and Material (red to 2.3:1 and 2.0:1, blue to 2.5:1 and 2.2:1), red falls to 2.8:1 in Carbon, and in Primer
it is just short.

The strong colors stay all the same. WCAG's 3:1 rule covers the parts needed to identify a control, and here those keep
the text color's contrast: the other ten letters in the name, the C in the CX, and in both the X's falling arm and the
foot of its rising one. The stripes are the mark's color, not what identifies the link. W3C's exemption for logos isn't
the reason, since it leaves out low contrast that comes from a site's own presentation, and the see-through bar is one.
Reaching 3:1 would turn the red to salmon and the blue to a pale sky blue in dark mode everywhere.

The frosted pairs stay out of `barSurfaces` in `contrast-checks.ts`. The bar's opacity is the lowest that passes the pairs
declared there, so adding them would make the bar more solid.

**The styling guides** record this in the same change. The color token strategy lists the three tokens and, beside its 3:1
rule for icons and graphics, the exception: these stripes only, on the frosted bar only. The component styling strategy's
"Logo and brand links" describes the drawn name and CX in place of its text example, and states the same exception and
what must keep full contrast.

_ADR: that the colors ignore the palette, and that the stripes may fall below 3:1 on the frosted bar, are in D1's new
ADR. ADR-068, which arrives with the phone bottom bar, decides that its contrast checks cover the wordmark over black and
white. The new ADR supersedes that part, narrowing it to what takes the text color, and ADR-068's status says so. Where
the tokens live: `none`, a tactical choice (code organization)._

### D3. In the top bars

`Wordmark` stays one link to Home and draws the name as inline SVG, so its colors follow the palette and mode. The name
is `10.125rem` wide in the wide bar and `7.75rem` in the phone's (162px and 124px), so it grows with the text size. Only
the width is set. The height follows from the drawing's own proportions, about 29px and 23px, which also keeps the C at
the drawing's left edge. Both are narrower than today's image and text (about 199px and 136px), so no row gets tighter.

On phones the link may shrink, down to the mark's 28px. When it is narrower than the name, the name gives way to the CX,
28px by 21px. The link is an `inline-size` container and a container query makes the swap, as `FilmHero` does for its own
layout. Such a container takes no width from what it holds, so the link's own width is set to the name's at both sizes.
Left to its content, as the wide bar's link is on the phone bottom bar's branch, it measured 0px in Chromium.

The phone link's height is set too, at today's `1.75rem` (28px), with either drawing centered in it. The name alone would
leave it 22.5px tall, under the 24px that `phone-width.spec.ts` asks of every control in that bar.

In a Chromium prototype of the row with three `3rem` controls, the name showed from 390px down to 300px wide, and the CX
took over at 280px, and at 360px and 320px with the text at 24px. The wide bar always shows the name.

The link is named "CineXplorer" by `aria-label`, and both drawings are hidden from assistive technology. Nothing changes
under the pointer, and the keyboard focus ring stays as it is. The name's C starts at the drawing's left edge, so the
film page's poster and Back link still line up with it.

_ADR: that the CX stands in for the name is in D1's new ADR. ADR-044 needs no change: the wordmark is still the link to
Home and not a heading. ADR-068 says it "gives up its visible text first and keeps its name": still so, with the CX now
taking the text's place. The rest: `none`, tactical choices._

### D4. In the browser tab and on a home screen

The tab icon is the CX in its dark-mode colors on its own dark plate, `#191510`, with rounded corners. A page's palette
doesn't reach the browser's tab strip, and without a plate the light-mode mark vanished on a dark strip. At 16px the CX
reads clearly, and the three colors shrink to a tint.

Three files go in a new `frontend/public/` folder, which Vite copies to the site's root under the same names:

- `icon.svg`, for current browsers.
- `favicon.ico`, one 32px image. Safari shows SVG icons only from version 26, and tools that don't read the page's links
  ask for this address. Production answers it today with the app's HTML, through `try_files` in `Caddyfile.prod`.
- `apple-touch-icon.png`, 180px, with square corners because iOS rounds them. Without it, an iPhone's home screen shows
  a picture of the page or a letter.

`index.html` links the three in place of `/vite.svg`. The content policy already allows the site's own images, and the
link tags don't touch the inline scripts whose hashes it lists.

_ADR: the plate is in D1's new ADR. The set of files: `none`, a tactical choice (code organization)._

### D5. The picture for shared links, and the beam that reaches the edge

`link-preview.png`, 1200px by 630px, sits in `frontend/public/` at an address that doesn't change with each build. It
shows the name on Marquee's dark page color, `#110E0A`, and the X's three stripes carry on to the picture's top edge.

**The rule for the longer beam:** the mark never changes, but where the name stands large with empty space above it, its
light may run to the edge. For now that means this picture and nowhere in the app.

The README opens with the same file. GitHub's own preview of the repository is set by uploading the file in the
repository's settings, which is done by hand.

_ADR: the rule is in D1's new ADR. The files and the README: `none`, obvious from the repository._

### D6. What goes away

With the stock image go its file, the Icons8 credit in `Footer` and the credit's test, in the same change. The new
drawings and letters are original and need no credit.

_ADR: `none`, obvious from the code._

### How we'll know it worked

- In all five palettes, light and dark, both bars show the drawn name with its three colors, and nothing else beside it.
  The stripes paint each mode's own values, in the name and in the CX.
- On a phone's bar with no room for the name, the CX shows alone, and the link is still named "CineXplorer". It measures
  at least 24px each way at every size the phone tests use.
- Chromium, Firefox and Safari show the CX in the tab, on light and dark tab strips.
- In production, `/icon.svg`, `/favicon.ico`, `/apple-touch-icon.png` and `/link-preview.png` each answer with an image
  type rather than the app's HTML.
- Nothing in the app names Icons8 or `vite.svg`.

### State

- **Resolved:** the mark, the lettering, the colors, where each form appears, and the longer beam's rule.
- **Open:** nothing that changes the design.
- **Next:** build it once the phone bottom bar has merged.

## Unknowns and Assumptions

- **The phone's bar is still being built.** The sizes and the swap were tried in a prototype of its row, in Chromium
  only. The build checks them in the real row, in WebKit and Firefox too, at a phone's width and with enlarged text.
- **The bottom bar's phone test reads the name as text.** `phone-width.spec.ts` finds "CineXplorer" inside the link to
  tell whether the name shows. A drawing has no text to find, so that check has to look at which drawing shows.
- **The production image's type for `.ico`.** Caddy takes it from the system's list, and the site sends `nosniff`. The
  stock Caddy image's list has it, and the build confirms it on the real one.
- **Likeness.** The mark was compared by eye with the logos of Letterboxd, TMDB, IMDb, Trakt and Plex, and shares its
  shape with none of them. That is not a trademark search.

## Scope Boundary (Won't Do)

- **Page titles, the description and the link preview's tags.** That separate change points its tags at
  `/link-preview.png`. Until it lands, a shared link still shows no picture.
- **A picture of its own for each film.** Every page shares this one.
- **The longer beam inside the app.** The sign-in and "Page not found" pages suit it, but would need layout work.
- **Emails, page headings, the footer and the legal pages.** They keep "CineXplorer" as plain text.
- **The top bars' layout,** which the phone bottom bar sets.
- **An installable app,** with a manifest and its larger icons.
- **The site's name.**

**Depends on:** the phone bottom bar, which changes `Wordmark`, `Footer`, `types.ts` and `contrast-checks.ts`.

## The Drawings

The name and the mark are drawn inline, so they follow the mode: `currentColor` is the text color, and each `var()` is the
variable Chakra writes for one of D2's tokens. The other three are files on their own and carry the dark-mode colors.

**The name**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -76 539.0 98">
  <path fill="currentColor" d="M262.38 -50.6L287.98 -50.6C302.12 -50.6 313.58 -39.14 313.58 -25C313.58 -10.86 302.12 0.6 287.98 0.6C283.8 0.6 279.86 -0.4 276.38 -2.17L276.38 21L262.38 21ZM51.2 -21.62L62.82 -11.51C56.26 -3.97 46.58 0.8 35.8 0.8C16.03 0.8 0 -15.23 0 -35C0 -54.77 16.03 -70.8 35.8 -70.8C46.58 -70.8 56.26 -66.03 62.82 -58.49L51.2 -48.38C47.46 -52.68 41.95 -55.4 35.8 -55.4C24.53 -55.4 15.4 -46.27 15.4 -35C15.4 -23.73 24.53 -14.6 35.8 -14.6C41.95 -14.6 47.46 -17.32 51.2 -21.62ZM391.78 -25C391.78 -10.86 380.32 0.6 366.18 0.6C352.04 0.6 340.58 -10.86 340.58 -25C340.58 -39.14 352.04 -50.6 366.18 -50.6C380.32 -50.6 391.78 -39.14 391.78 -25ZM465.61 -12.8C469.29 -12.8 472.59 -14.43 474.82 -17L484.94 -8.2C480.24 -2.81 473.33 0.6 465.61 0.6C451.48 0.6 440.01 -10.86 440.01 -25C440.01 -39.14 451.48 -50.6 465.61 -50.6C478.18 -50.6 488.64 -41.54 490.8 -29.6C491.07 -28.11 491.21 -26.57 491.21 -25C491.21 -23.36 491.06 -21.75 490.77 -20.2L454.4 -20.2C456.26 -15.85 460.58 -12.8 465.61 -12.8ZM174.28 -12.8C177.95 -12.8 181.25 -14.43 183.49 -17L193.6 -8.2C188.91 -2.81 181.99 0.6 174.28 0.6C160.14 0.6 148.68 -10.86 148.68 -25C148.68 -39.14 160.14 -50.6 174.28 -50.6C186.85 -50.6 197.3 -41.54 199.47 -29.6C199.74 -28.11 199.88 -26.57 199.88 -25C199.88 -23.36 199.72 -21.75 199.43 -20.2L163.06 -20.2C164.92 -15.85 169.25 -12.8 174.28 -12.8ZM201.38 -70L218.38 -70L225.16 -58.42L236.95 -38.29L259.38 0L242.38 0L227.66 -25.14L209.88 0L201.38 0L218.19 -41.29ZM95.18 -50L118.68 -50C131.62 -50 142.12 -39.53 142.18 -26.6L142.18 0L128.18 0L128.18 -26.5C128.18 -31.75 123.93 -36 118.68 -36C113.43 -36 109.18 -31.75 109.18 -26.5L109.18 0L95.18 0ZM398.28 -50L421.78 -50C428.86 -50 435.21 -46.87 439.51 -41.92L428.95 -32.73C427.21 -34.73 424.64 -36 421.78 -36C416.53 -36 412.28 -31.75 412.28 -26.5L412.28 0L398.28 0ZM497.71 -50L521.21 -50C528.29 -50 534.64 -46.87 538.95 -41.92L528.38 -32.73C526.64 -34.73 524.08 -36 521.21 -36C515.97 -36 511.71 -31.75 511.71 -26.5L511.71 0L497.71 0ZM320.08 -73L334.08 -73L334.08 0L320.08 0ZM70 -50L84 -50L84 0L70 0ZM378.38 -25C378.38 -31.74 372.92 -37.2 366.18 -37.2C359.44 -37.2 353.98 -31.74 353.98 -25C353.98 -18.26 359.44 -12.8 366.18 -12.8C372.92 -12.8 378.38 -18.26 378.38 -25ZM300.18 -25C300.18 -31.74 294.72 -37.2 287.98 -37.2C282.56 -37.2 277.97 -33.67 276.38 -28.79L276.38 -21.21C277.97 -16.33 282.56 -12.8 287.98 -12.8C294.72 -12.8 300.18 -18.26 300.18 -25ZM85.68 -64.6C85.68 -59.81 81.79 -55.92 77 -55.92C72.21 -55.92 68.32 -59.81 68.32 -64.6C68.32 -69.39 72.21 -73.28 77 -73.28C81.79 -73.28 85.68 -69.39 85.68 -64.6ZM465.61 -37.2C460.5 -37.2 456.13 -34.06 454.31 -29.6L476.92 -29.6C475.1 -34.06 470.73 -37.2 465.61 -37.2ZM174.28 -37.2C169.17 -37.2 164.79 -34.06 162.98 -29.6L185.58 -29.6C183.77 -34.06 179.39 -37.2 174.28 -37.2Z"/>
  <path fill="var(--chakra-colors-beam-red)" d="M225.16 -58.42L229.88 -70L239.71 -70L229.81 -50.48L225.16 -58.42Z"/>
  <path fill="var(--chakra-colors-beam-green)" d="M229.81 -50.48L239.71 -70L249.55 -70L233.68 -43.87L229.81 -50.48Z"/>
  <path fill="var(--chakra-colors-beam-blue)" d="M233.68 -43.87L249.55 -70L259.38 -70L236.95 -38.29L233.68 -43.87Z"/>
</svg>
```

**The mark**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 7.5 64 49">
  <path fill="currentColor" d="M23 8L36 8L39.04 13.22L48.44 29.33L64 56L51 56L41.22 39.24L29 56L23 56L33.96 26.78ZM19.12 8.5L25.29 19.06C24.86 19.02 24.43 19 24 19C16.82 19 11 24.82 11 32C11 39.18 16.82 45 24 45C24.43 45 24.86 44.98 25.29 44.94L19.12 55.5C8.21 53.25 0 43.58 0 32C0 20.42 8.21 10.75 19.12 8.5Z"/>
  <path fill="var(--chakra-colors-beam-red)" d="M39.04 13.22L41 8L48.67 8L42.86 19.77L39.04 13.22Z"/>
  <path fill="var(--chakra-colors-beam-green)" d="M42.86 19.77L48.67 8L56.33 8L45.93 25.02L42.86 19.77Z"/>
  <path fill="var(--chakra-colors-beam-blue)" d="M45.93 25.02L56.33 8L64 8L48.44 29.33L45.93 25.02Z"/>
</svg>
```

**The tab icon (`icon.svg`, and the source of `favicon.ico`)**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path fill="#191510" d="M12 0L52 0C58.63 0 64 5.37 64 12L64 52C64 58.63 58.63 64 52 64L12 64C5.37 64 0 58.63 0 52L0 12C0 5.37 5.37 0 12 0Z"/>
  <path fill="#EFE9DC" d="M24.41 11.75L35.38 11.75L37.94 16.15L45.88 29.75L59 52.25L48.03 52.25L39.78 38.11L29.47 52.25L24.41 52.25L33.65 27.6ZM21.13 12.17L26.33 21.08C25.98 21.05 25.62 21.03 25.25 21.03C19.19 21.03 14.28 25.94 14.28 32C14.28 38.06 19.19 42.97 25.25 42.97C25.62 42.97 25.98 42.95 26.33 42.92L21.13 51.83C11.92 49.93 5 41.77 5 32C5 22.23 11.92 14.07 21.13 12.17Z"/>
  <path fill="#FF5449" d="M37.94 16.15L39.59 11.75L46.06 11.75L41.17 21.68L37.94 16.15Z"/>
  <path fill="#3CCB7A" d="M41.17 21.68L46.06 11.75L52.53 11.75L43.75 26.11L41.17 21.68Z"/>
  <path fill="#5A97FF" d="M43.75 26.11L52.53 11.75L59 11.75L45.88 29.75L43.75 26.11Z"/>
</svg>
```

**The home-screen icon (source of `apple-touch-icon.png`)**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path fill="#191510" d="M0 0L64 0L64 64L0 64Z"/>
  <path fill="#EFE9DC" d="M26.09 16.25L34.62 16.25L36.62 19.67L42.79 30.25L53 47.75L44.47 47.75L38.05 36.75L30.03 47.75L26.09 47.75L33.28 28.58ZM23.55 16.58L27.59 23.51C27.32 23.48 27.03 23.47 26.75 23.47C22.04 23.47 18.22 27.29 18.22 32C18.22 36.71 22.04 40.53 26.75 40.53C27.03 40.53 27.32 40.52 27.59 40.49L23.55 47.42C16.39 45.95 11 39.6 11 32C11 24.4 16.39 18.05 23.55 16.58Z"/>
  <path fill="#FF5449" d="M36.62 19.67L37.91 16.25L42.94 16.25L39.13 23.97L36.62 19.67Z"/>
  <path fill="#3CCB7A" d="M39.13 23.97L42.94 16.25L47.97 16.25L41.14 27.42L39.13 23.97Z"/>
  <path fill="#5A97FF" d="M41.14 27.42L47.97 16.25L53 16.25L42.79 30.25L41.14 27.42Z"/>
</svg>
```

**The shared link picture (source of `link-preview.png`)**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <path fill="#110E0A" d="M0 0L1200 0L1200 630L0 630Z"/>
  <path fill="#EFE9DC" d="M588.15 335.5L630.9 335.5C654.51 335.5 673.65 354.64 673.65 378.25C673.65 401.86 654.51 421 630.9 421C623.93 421 617.34 419.33 611.53 416.37L611.53 455.07L588.15 455.07ZM235.49 383.9L254.9 400.77C243.94 413.37 227.79 421.34 209.78 421.34C176.77 421.34 150 394.57 150 361.55C150 328.54 176.77 301.77 209.78 301.77C227.79 301.77 243.94 309.73 254.9 322.33L235.49 339.2C229.25 332.02 220.05 327.49 209.78 327.49C190.97 327.49 175.72 342.74 175.72 361.55C175.72 380.37 190.97 395.62 209.78 395.62C220.05 395.62 229.25 391.08 235.49 383.9ZM804.24 378.25C804.24 401.86 785.1 421 761.49 421C737.88 421 718.74 401.86 718.74 378.25C718.74 354.64 737.88 335.5 761.49 335.5C785.1 335.5 804.24 354.64 804.24 378.25ZM927.54 398.63C933.67 398.63 939.18 395.91 942.91 391.62L959.8 406.3C951.96 415.31 940.41 421 927.54 421C903.93 421 884.79 401.86 884.79 378.25C884.79 354.64 903.93 335.5 927.54 335.5C948.52 335.5 965.98 350.63 969.6 370.57C970.05 373.06 970.29 375.63 970.29 378.25C970.29 380.99 970.03 383.67 969.53 386.27L908.8 386.27C911.91 393.53 919.13 398.63 927.54 398.63ZM441.03 398.63C447.17 398.63 452.67 395.91 456.41 391.62L473.29 406.3C465.46 415.31 453.91 421 441.03 421C417.42 421 398.28 401.86 398.28 378.25C398.28 354.64 417.42 335.5 441.03 335.5C462.02 335.5 479.47 350.63 483.09 370.57C483.54 373.06 483.78 375.63 483.78 378.25C483.78 380.99 483.52 383.67 483.03 386.27L422.29 386.27C425.41 393.53 432.62 398.63 441.03 398.63ZM486.29 303.11L514.67 303.11L526 322.45L545.69 356.06L583.14 420L554.75 420L530.16 378.02L500.48 420L486.29 420L514.36 351.04ZM308.94 336.5L348.18 336.5C369.8 336.5 387.34 353.98 387.43 375.58L387.43 420L364.05 420L364.05 375.75C364.05 366.99 356.94 359.88 348.18 359.88C339.42 359.88 332.32 366.99 332.32 375.75L332.32 420L308.94 420ZM815.09 336.5L854.33 336.5C866.16 336.5 876.76 341.73 883.95 350L866.31 365.34C863.4 362 859.11 359.88 854.33 359.88C845.57 359.88 838.47 366.99 838.47 375.75L838.47 420L815.09 420ZM981.14 336.5L1020.38 336.5C1032.2 336.5 1042.81 341.73 1050 350L1032.36 365.34C1029.45 362 1025.16 359.88 1020.38 359.88C1011.62 359.88 1004.52 366.99 1004.52 375.75L1004.52 420L981.14 420ZM684.5 298.1L707.88 298.1L707.88 420L684.5 420ZM266.89 336.5L290.27 336.5L290.27 420L266.89 420ZM781.86 378.25C781.86 367 772.74 357.88 761.49 357.88C750.23 357.88 741.11 367 741.11 378.25C741.11 389.5 750.23 398.63 761.49 398.63C772.74 398.63 781.86 389.5 781.86 378.25ZM651.27 378.25C651.27 367 642.15 357.88 630.9 357.88C621.86 357.88 614.19 363.77 611.53 371.92L611.53 384.58C614.19 392.73 621.86 398.63 630.9 398.63C642.15 398.63 651.27 389.5 651.27 378.25ZM293.08 312.12C293.08 320.13 286.59 326.62 278.58 326.62C270.58 326.62 264.09 320.13 264.09 312.12C264.09 304.12 270.58 297.63 278.58 297.63C286.59 297.63 293.08 304.12 293.08 312.12ZM927.54 357.88C919 357.88 911.69 363.13 908.66 370.57L946.41 370.57C943.38 363.13 936.07 357.88 927.54 357.88ZM441.03 357.88C432.5 357.88 425.19 363.13 422.16 370.57L459.91 370.57C456.87 363.13 449.56 357.88 441.03 357.88Z"/>
  <path fill="#FF5449" d="M533.77 335.7L526 322.45L657.29 -0L704.02 -0L533.77 335.7Z"/>
  <path fill="#3CCB7A" d="M540.23 346.74L533.77 335.7L704.02 -0L750.75 -0L540.23 346.74Z"/>
  <path fill="#5A97FF" d="M545.69 356.06L540.23 346.74L750.75 -0L797.48 -0L545.69 356.06Z"/>
</svg>
```
