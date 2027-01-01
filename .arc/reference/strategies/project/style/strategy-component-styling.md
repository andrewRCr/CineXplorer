# Component Styling Strategy

**Version:** 1.0 | **Updated:** 2025-11-17 | **Status:** Active

## Purpose

Guide for building UI components in CineXplorer using Chakra UI v3 recipes, wrapper components, and semantic tokens.
Organized by component type ("what are you building?") rather than token category.

**Use this when:**

- Building a new component and need to choose correct patterns
- Implementing buttons, forms, status indicators, or interactive elements
- Understanding which recipe variant or wrapper to use
- Converting hardcoded styles to semantic patterns

**For color token reference:**

- **Color tokens**: See [Color Token System](./strategy-color-tokens.md)
- **Layout dimensions**: See [Layout Token Strategy](./strategy-layout-tokens.md)
- **Architectural decisions**: See ADRs 005-016 in `.arc/reference/adr/`

**Not covered here:**

- Token naming conventions (see Color Token System)
- Accessibility contrast requirements (see Color Token System)
- Theme implementation (see ADR-005: Unified Theme Adapter Layer)
- Adding new themes (see theme adapter files in `frontend/src/theme/color/adapters/`)

---

## Table of Contents

1. [Quick Decision Tree](#quick-decision-tree)
2. [Building Surfaces](#building-surfaces)
3. [Building Buttons](#building-buttons)
4. [Building Status Indicators](#building-status-indicators)
5. [Building Interactive Elements](#building-interactive-elements)
6. [Building Movie-Specific UI](#building-movie-specific-ui)
7. [Building Pages That Load](#building-pages-that-load)
8. [Common Patterns](#common-patterns)
9. [Common Mistakes and Anti-Patterns](#common-mistakes-and-anti-patterns)
10. [Related Documentation](#related-documentation)

---

## Quick Decision Tree

**Start here:** What are you building?

```
What am I styling?
├─ Status/feedback indicator? → [Status Indicators](#building-status-indicators)
│  ├─ Inline feedback: Alert with status="success/warning/error/info"
│  ├─ Compact label: Badge with variant="success/warning/error/info/neutral"
│  └─ Floating notification: toaster.success/error/warning/info/loading()
│
├─ Button or action? → [Building Buttons](#building-buttons)
│  ├─ Primary action (highest emphasis): variant="solid"
│  ├─ Paired secondary action: variant="secondary"
│  ├─ Standalone utility/navigation: variant="outline"
│  ├─ Embedded control: variant="subtle"
│  └─ Dismissive action: variant="ghost"
│
├─ Surface/container? → [Building Surfaces](#building-surfaces)
│  ├─ Page background: bg="background"
│  ├─ Card/panel (1st elevation): bg="layer-01"
│  ├─ Narrow navigation bars: css={barSurface}
│  ├─ Modal/dialog (2nd elevation): bg="layer-02"
│  └─ Dropdown over modal (3rd elevation): bg="layer-03"
│
├─ Interactive text/link? → [Interactive Elements](#building-interactive-elements)
│  └─ Use TextLink component or tertiary tokens
│
├─ Form input? → [Interactive Elements](#building-interactive-elements)
│  ├─ Text input: StyledInput wrapper
│  ├─ Textarea: StyledTextarea wrapper
│  ├─ Select: Chakra Select with recipe
│  ├─ Checkbox: Chakra Checkbox with recipe
│  ├─ Radio: Chakra RadioGroup with recipe
│  └─ Switch: Chakra Switch with recipe
│
├─ Movie rating/badge? → [Movie UI](#building-movie-specific-ui)
│  ├─ TMDB scores: Plain dot and number or dash on cards; outlined or filled chip on the film page
│  ├─ User ratings, marks and selected filters: imdb-gold
│  └─ Genre tags: Badge variant="neutral"
│
└─ Page or picture that loads? → [Pages That Load](#building-pages-that-load)
   ├─ Page with no placeholders: LoadingContent
   ├─ List: its placeholders, at least 100svh tall
   └─ Picture from TMDB: TmdbPicture
```

**Still unsure?** Check the [Color Token System](./strategy-color-tokens.md) for detailed token reference.

---

## Building Surfaces

Surfaces are container backgrounds that establish elevation hierarchy in your UI.

### Core Surface Tokens

**Base layer (lowest elevation):**

```tsx
// Page background
<Box bg="background">
  <Text color="foreground">Body text</Text>
</Box>
```

**Elevated surfaces (layer system):**

CineXplorer uses IBM Carbon's layer-based elevation philosophy (see ADR-006). All themes provide 3 distinct elevation levels:

```tsx
// First elevation: Cards, panels, content containers
<Card bg="layer-01">
  <Text color="foreground">Card content</Text>
</Card>

// Second elevation: Modals, dialogs, elevated panels
<Modal>
  <Modal.Content bg="layer-02">
    <Text color="foreground">Modal content</Text>
  </Modal.Content>
</Modal>

// Third elevation: Dropdowns over modals, highest z-index surfaces
<Menu>
  <Menu.Content bg="layer-03">
    <Text color="foreground">Dropdown menu</Text>
  </Menu.Content>
</Menu>
```

Small dialogs built with `DialogFrame` use `layer-01` and share the
[small-dialog layout](./strategy-layout-tokens.md#small-dialogs) below `md`.

**Floating navigation surfaces:**

Use `barSurface` from `frontend/src/theme/bar-surface.ts` on the narrow top bar and the floating bottom bar,
including its folded button. It pairs `bar-surface` (the palette and mode's translucent `layer-01`) with
`blur(18px) saturate(1.5)`. It falls back to solid `layer-01` when backdrop filtering is unavailable or reduced
transparency is requested. Use solid `layer-01` for the top bar while the page is at its top (`useIsPageAtTop`), so
Safari's status area matches it, and while inline search is open, so the field border has a solid background.
`useNarrowBarSurface` makes that choice for the top bar and for the filter bar below `lg`. Each control in that
bar has a solid `layer-01` base, since text on a translucent fill loses contrast over a bright poster. The wide
filter bar stays solid `layer-01`.

**Overlay surfaces:**

```tsx
// Tooltips, popovers, dropdowns (context-dependent elevation)
<Tooltip>
  <Tooltip.Content bg="popover">
    <Text color="on-popover">Tooltip text</Text>
  </Tooltip.Content>
</Tooltip>
```

**Note:** `popover` is a distinct token with semantic meaning "overlay content". Theme adapters typically implement it by
mapping to `layer-02` (popovers over base content) or `layer-03` (popovers over modals) depending on z-index context.

### Light Mode Alternating Pattern

**Important:** Light mode uses alternating layers (see ADR-008):

```
Light Mode Pattern:
background:  #ffffff (white)
layer-01:    #f4f4f4 (gray)
layer-02:    #ffffff (white - alternates back!)
layer-03:    #f4f4f4 (gray - alternates back!)

Dark Mode Pattern:
background:  #161616 (darkest)
layer-01:    #262626 (progressively lighter)
layer-02:    #393939 (progressively lighter)
layer-03:    #525252 (progressively lighter)
```

Marquee follows the same order: its pale-cream page and panel (`background` and `layer-02`, `#FBF6E9`) alternate
with deep-cream cards and raised surfaces (`layer-01` and `layer-03`, `#F2E8CE`). Dark layers progressively lighten
in every theme.

**Why alternating in light mode:** Progressive darkening on white becomes indistinguishable. Alternating creates clear
visual "nesting" - you can see when elements are inside others.

### Borders on Surfaces

**Use per-layer border hierarchy for visibility:**

```tsx
// Card on background/layer-01 (use border-strong-01)
<Card bg="layer-01" borderWidth="1px" borderColor="border-strong-01">
  Card content
</Card>

// Panel on layer-02 (use border-strong-02 for visibility)
<Box bg="layer-02" borderWidth="1px" borderColor="border-strong-02">
  Panel content
</Box>
```

**Border Color Hierarchy: 2-Tier vs 5-Tier Pattern (ADR-008)**

CineXplorer provides 5 border tokens in the API (`border-subtle-00`, `border-subtle-02`, `border-strong-01/02/03`)
but their implementation differs by mode:

| Mode      | Border Tiers          | Rationale                                                                           |
|-----------|-----------------------|-------------------------------------------------------------------------------------|
| **Light** | **2 distinct values** | Alternating layers (white ↔ gray ↔ white) - same border works on both               |
| **Dark**  | **5 distinct values** | Progressive layers (darker → lighter → lightest) - each layer needs adjusted border |

**Light Mode Implementation:**

- `border-subtle-00` and `border-subtle-02` → same value
- `border-strong-01`, `border-strong-02`, `border-strong-03` → same value
- Why: Layers alternate (white ↔ gray), same border visible on both backgrounds

**Dark Mode Implementation:**

- Each token has distinct value, progressively lightening
- Why: Layers progressively lighten, borders must adjust per layer for visibility
- Deltas match IBM Carbon's official progression (~13% subtle, ~21%/24% strong)

**Component usage stays clean:**

```tsx
// Use semantic per-layer tokens - implementation handles mode differences
<Card bg="layer-01" borderColor="border-strong-01">Card</Card>
<Modal bg="layer-02" borderColor="border-strong-02">Modal</Modal>
<Menu bg="layer-03" borderColor="border-strong-03">Menu</Menu>
```

**Why this architecture:**

- Semantic clarity: Token name indicates intent (`border-strong-02` on modals)
- No mode-specific logic needed in components
- Can differentiate per-layer in future without API changes
- Industry-aligned with IBM Carbon and Shopify Polaris patterns

**Implementation:** See `frontend/src/theme/color/utils.ts` (`deriveBorderHierarchy` function) for derivation logic.

### Shadows on Surfaces

**Shadows are optional enhancement** (not required for elevation - layers handle visibility):

```tsx
// Card with optional shadow
<Card bg="layer-01" boxShadow="shadow-sm">
  Card with subtle shadow
</Card>

// Modal with optional shadow
<Modal>
  <Modal.Content bg="layer-02" boxShadow="shadow-lg">
    Modal with large shadow
  </Modal.Content>
</Modal>
```

**Available shadow tokens:**

- `shadow-sm` - Subtle elevation (cards)
- `shadow-md` - Medium elevation (popovers, dropdowns)
- `shadow-lg` - High elevation (modals, dialogs)

Chakra's own `xs` to `2xl` shadows render as these roles too ([Color Token System § Chakra's Own
Tokens](./strategy-color-tokens.md#chakras-own-tokens)); name the role directly.

### Interaction States on Surfaces

The menu, select and combobox recipes, and the search bar's suggestion list, give the highlighted item a solid
`tertiary` fill with `on-tertiary` text. In forced colors, the highlight is a solid 2px outline in the system
color `Highlight`, inset 2px so neighboring items can't clip it. Menu and Select keep focus on their list;
Combobox and the bar's list keep input focus and identify the active option. The highlight marks keyboard and
pointer navigation. A chosen option shows its check mark (`Menu.ItemIndicator` inside a
`Menu.RadioItem`, `Select.ItemIndicator` or `Combobox.ItemIndicator`), never a fill, so the choice stays distinguishable
from the highlight.

**For interactive surfaces** (cards with hover and selectable list items):

```tsx
// Card with hover state
<Card
  bg="layer-01"
  _hover={{ bg: "layer-hover-01" }}
  _active={{ bg: "layer-active-01" }}
  cursor="pointer"
>
  Hoverable card
</Card>

// Selected list item
<Box
  bg={isSelected ? "layer-selected-01" : "layer-01"}
  _hover={{ bg: isSelected ? "layer-selected-01" : "layer-hover-01" }}
>
  {isSelected ? "Selected" : "Not selected"}
</Box>
```

**Available interaction tokens per layer:**

- `layer-hover-01` / `layer-hover-02` for hover
- `layer-selected-01` / `layer-selected-02` for selection
- `layer-active-01` / `layer-active-02` for press

The default layer derivation blends 12% of the foreground into the surface for hover and 16% for selection and
press (ADR-016). Palettes can adjust these colors to preserve contrast. Focus uses the component's focus indicator.

---

## Building Buttons

Buttons use Chakra UI v3 recipes with 5 variants, each serving distinct semantic purposes.
All interaction states (hover, active, focus) are handled automatically by the recipe system.

**Recipe reference:** `frontend/src/theme/recipes/button.ts`

### Button Variants Quick Reference

| Variant       | Emphasis   | Visual            | Use Cases                                          |
|---------------|------------|-------------------|----------------------------------------------------|
| **solid**     | Highest    | Filled background | Primary actions: "Save", "Submit", "Browse Movies" |
| **secondary** | High       | Accent text       | Secondary action in form pairs with primary        |
| **outline**   | Medium     | Grey border/text  | Standalone utility: "Back", OAuth, filters         |
| **subtle**    | Medium-Low | Muted fill        | Embedded in panels: theme selectors, sort controls |
| **ghost**     | Lowest     | Text only         | Dismissive: "Skip", "Close", "Dismiss"             |

### Solid Variant (Primary Actions)

**Use for:** The most important action on the page

```tsx
<Button variant="solid">Save Changes</Button>
```

Uses primary semantic tokens with improved interaction states for better visibility across themes (see ADR-016).

**Examples:** "Save", "Submit", "Browse Movies", "Add to Watchlist"

### Secondary Variant (Form Pairs)

**Use for:** Secondary action paired with a primary solid button

```tsx
<Button variant="secondary">Cancel</Button>
```

The `on-button-secondary` label uses the palette's accent color to tie the action to the primary button.
The hover and pressed fills tint the page or dialog surface, with a neutral border. Each palette sets the tint
strength and label shade to keep text readable.

**Examples:** "Cancel" next to "Save", "Back" next to "Continue"

**Common mistake:** Using secondary for standalone utility actions. Use outline variant instead.

### Outline Variant (Standalone Utility)

**Use for:** Standalone utility actions, navigation, OAuth, filters

```tsx
<Button variant="outline">Back to Results</Button>
```

**Key distinction:** Uses **grey/neutral text color** for standalone actions not paired with primary button.
Hover adds primary-colored border to signal interactivity.

**Examples:** "Back to Results" (standalone), OAuth buttons (Google/GitHub), filter toggles, "Cancel" when used alone

**Critical:** Text/icons do NOT change color on hover - only background and border change. This maintains visual consistency.

### Subtle Variant (Embedded Controls)

**Use for:** Actions embedded within panels or cards

```tsx
<Button variant="subtle">Options</Button>
<Button variant="subtle" selected={isActive}>Theme</Button>
```

Pass `selected` for a toggle such as a Library filter or a person's role filter. When selected, it has an
`imdb-gold/28` fill and an `imdb-gold` border that holds on hover. When off, its fill goes from `foreground/6`
to `foreground/12` on hover. Both states use `foreground` for text. See
[ADR-071](../../../adr/adr-071-turn-a-films-marks-gold-when-they-are-on.md).

Explore choices use those fills for buttons and checkboxes. A selected choice has a 1px `imdb-gold` edge, an
unselected choice has a transparent edge, and both use `foreground` text. An open pop-up and its control share
a `layer-02` surface and a `border-strong-02` outline. The control covers the seam and its text turns gold when
the filter is on. The pop-up stays inside the bar and shifts left as needed to stay inside the window.

### Ghost Variant (Dismissive Actions)

**Use for:** Low-priority or dismissive actions

```tsx
<Button variant="ghost">Skip</Button>
```

**Important:** Hover includes BOTH background change and text color change for sufficient visual feedback.

**Examples:** "Skip", "Close", "Dismiss", "Maybe Later", low-priority navigation

### Decision Tree: Which Button Variant?

```
1. Is this the main action on the page?
   └─ Yes → solid

2. Is this paired with a primary button in a form/dialog?
   └─ Yes → secondary (the on-button-secondary label ties it to the primary action)

3. Is this a standalone utility/navigation action?
   └─ Yes → outline (grey text for standalone context)

4. Is this embedded within a panel/card?
   └─ Yes → subtle (optionally with selected prop)

5. Is this a dismissive/low-priority action?
   └─ Yes → ghost
```

### Secondary vs Outline: Critical Distinction

The difference between `secondary` and `outline` is **context-based**, not just visual preference:

- **Use secondary when:** Button appears next to a primary solid button (Save + Cancel, Submit + Back)
    - The `on-button-secondary` accent label ties the pair together
    - Signals "these two buttons are related choices"

- **Use outline when:** Button appears standalone or in groups of similar actions (Back, OAuth, filters)
    - Grey text signals independent utility action
    - No implied relationship to a primary action

**Real-world example:**

- Dialog with "Save" + "Cancel" → Use `solid` + `secondary` (paired)
- Movie detail "Back to Results" → Use `outline` (standalone)
- OAuth buttons (Google, GitHub) → Use `outline` (standalone utility group)

### Implementation Notes

All button variants use Chakra UI v3's recipe system. The recipe automatically applies interaction states
(`_hover`, `_active`, `_focusVisible`) based on variant selection - no inline styles needed.

**Recipe location:** `frontend/src/theme/recipes/button.ts`
**WCAG compliance:** Meets 2.4.7 (Focus Visible) via keyboard-only focus rings
**Interaction states:** See ADR-016 for improved contrast rationale

For implementation details and compound variant logic (selection state), see the recipe file.

---

## Building Status Indicators

Status indicators use Chakra UI v3 recipes with semantic status variants. Alerts, Badges, and Toasts provide visual
feedback for outcomes, states, and categorization.

### Alerts

Alerts use slot recipes with 4 status variants. The recipe handles all styling automatically.

```tsx
<Alert.Root status="success">
  <Alert.Indicator />
  <Alert.Title>Success</Alert.Title>
  <Alert.Description>Changes saved successfully</Alert.Description>
</Alert.Root>
```

**Available status variants:**

| Status    | Use Cases                                    | Color |
|-----------|----------------------------------------------|-------|
| `success` | Confirmations, positive feedback             | Green |
| `warning` | Validation warnings, caution states          | Amber |
| `error`   | Errors, critical alerts                      | Red   |
| `info`    | Informational messages, tips, neutral status | Blue  |

**What the recipe provides:**

- Subtle opacity backgrounds (10%) with semantic borders
- Icon and title with semantic color for emphasis
- Description with foreground color for readability on subtle backgrounds
- Consistent spacing and layout

**Recipe reference:** `frontend/src/theme/recipes/alert.ts`

### Badges

Badges use recipes with 5 variants for status and categorization.

```tsx
<Badge variant="success">Active</Badge>
<Badge variant="neutral">Genre: Action</Badge>
```

**Available variants:**

| Variant   | Use Cases                                                                    | Color |
|-----------|------------------------------------------------------------------------------|-------|
| `success` | Positive status, active states                                               | Green |
| `warning` | Caution states, pending status                                               | Amber |
| `error`   | Danger, deleted, error states                                                | Red   |
| `info`    | Informational, new items, neutral status                                     | Blue  |
| `neutral` | Genre tags, content ratings, neutral labels, few-vote film page scores       | Grey  |

**What the recipe provides:**

- Solid backgrounds with high-contrast text (uses `on-*` color pairs)
- Consistent sizing and padding
- Semantic color mappings

**Recipe reference:** `frontend/src/theme/recipes/badge.ts`

### Toasts

Toasts provide temporary, non-blocking feedback for user actions and system events. Unlike inline Alerts,
toasts overlay UI content and use solid backgrounds with colored left accent borders for readability.

**When a toast fits:** a toast vanishes on a timer and is easy to miss, especially with a screen reader, so use one
only to:

- confirm an action whose result isn't visible where the visitor is, ideally with one action such as Undo (the
  watchlist toast);
- report a background save that failed after an optimistic update;
- report a failure no component on screen owns (the global server-error toast).

Greetings, progress for an action on the same screen, form errors and notices the visitor must act on don't use
toasts: progress goes to the control's loading state (a button's `loading` and `loadingText`), and errors and notices
go to an Alert next to the form (see [Alert Positioning](#alert-positioning)).

Use a short, emphasized title for what the action did. The optional description continues on the same line and
wraps with it. For a film save, use the shared copy in `saveFeedback.ts` for any further change the visitor needs
to know about. Give Undo an accessible name that includes the film's title.

```tsx
import { priorityToaster } from "@/components/core/chakra/toaster";

priorityToaster.error({
  title: "We couldn't sign you out.",
  description: "You're still signed in.",
});
```

`toaster` puts routine feedback at the bottom right. It clears the open bottom bar on narrow screens, Back to top while
it shows, and the footer on every page once that is in view. In a short window the notice can overlap those controls so
the newest notice fits. Beside an open film pop-up, Explore's open filters, the footer's open palette menu or the log
dialog, it keeps clear of the controls each reports with `usePlaceForNotices`: a pop-up's or the menu's own, and the row
that holds the dialog's Save. `priorityToaster` puts important feedback at the top right, below the top bar, including
confirmation when a password reset signs the visitor in.

Notices use a solid `layer-03` surface with a status accent. They fit the window with side margins, up to 24rem
wide. Undo shares the row when the text keeps enough room. Longer actions and Undo in tighter widths sit below the
text. Each stack sheds its oldest timed notices when it exceeds half the window's height, keeping the newest and
any notices that wait to be closed. A notice that leaves fades where it stands, even as another goes, so it never
crosses what is below it and catches a second press on its buttons. The whole stack can still move and take it along,
as at a page's end in a short window or beside an open pop-up.

Film-save confirmations stay for four seconds, or eight with a button. Errors default to eight seconds, info to five,
and warnings to six. A film's failed Undo stays until closed, unless the server refuses to turn Watched off. That
and a log that can't be deleted take an error's eight seconds. Loading notices stay until dismissed by the caller.
Timers pause while the visitor hovers over or focuses the notices, or while the page is hidden.

In Arrange and the phone's film pop-up, Tab moves from the last dialog control through bottom notices, newest
first, then to the first dialog control. Shift+Tab reverses the order. Escape from a notice returns focus to the
dialog control it came from. Dismissing or acting on the notice also returns focus there. After a keyboard removal
in Arrange, the next film takes focus and the removal's Undo is one Tab away.

See `frontend/src/components/core/chakra/toaster.tsx` and
[ADR-073](../../../adr/adr-073-say-what-a-press-did-in-one-line-and-let-the-keyboard-reach-it.md).

### Key Distinction: Alert vs Badge vs Toast

| Component | Background               | Status Indication  | Text Colors                              |
|-----------|--------------------------|--------------------|------------------------------------------|
| Alert     | 10% opacity tint         | Full border + icon | Title: semantic, Description: foreground |
| Badge     | Solid semantic fill      | Background color   | `on-*` tokens (high contrast)            |
| Toast     | Solid layer (`layer-03`) | Left accent border | Title: semantic, Description: foreground |

**Why toasts differ from alerts:** Alerts are inline and don't overlap content, so subtle tints work well.
Toasts float over varied backgrounds and need solid fills for consistent readability.

### When to Use: Alert vs Toast

| Scenario                                    | Use                  | Status  | Rationale                                                |
|---------------------------------------------|----------------------|---------|----------------------------------------------------------|
| Success not visible on screen (save, Undo)  | Toast                | success | Ephemeral confirmation, user continues workflow          |
| Success that redirects away                 | Toast                | success | Page is changing anyway                                  |
| Progress of an action on this screen        | Loading state        | —       | The control the visitor used shows it                    |
| Auth error (wrong credentials)              | Alert                | error   | User needs to read and correct their input               |
| Email verification needed                   | Alert with action    | info    | Workflow requirement, not user mistake; resend action    |
| Session expired                             | Alert                | info    | Expected behavior, not error; redirect to login          |
| Registration success with CTA               | Alert                | success | Persistent "check email" message, user may look away     |
| Error no component on screen owns           | Toast                | error   | Global server error; nothing on screen can show it       |
| A form's request failed (email not sent)    | Alert                | error   | The visitor retries from the same form                   |
| Blocking state (rate limited, locked)       | Alert                | warning | User must wait/address before proceeding                 |
| Page-level warning (unsaved changes)        | Alert                | warning | Contextual to current page state                         |
| Informational banner (maintenance, feature) | Alert                | info    | Persistent awareness needed                              |

**General principles:**

- **Toasts** = Ephemeral, non-blocking, auto-dismiss, feedback on completed actions
- **Alerts** = Persistent, contextual, requires user awareness/action

**Alert status selection:**

- `error` (red) = User made a mistake that needs correction, or the form's request failed (wrong input, email not
  sent)
- `warning` (yellow) = User action is blocked by external factor (rate limit, locked, a verification email that
  couldn't be sent)
- `info` (blue) = Workflow requirement or expected state (verification needed, session expired)
- `success` (green) = Positive outcome the visitor should see (account created, email verified, signed out)

### Alert Positioning

The sign-in, password recovery and registration forms place alerts in their cards, above the form.
Registration errors wrap within the card, including long unbroken words.

**Announcing notices:** a non-error notice carries no live role of its own. Show it where it belongs and pass its
text to `announce` (`@/lib/announcer`), which writes it into the app's one polite live region, `LiveAnnouncer`. That
region mounts once at app start beside the toasters, renders straight into `<body>` where a modal dialog's page hiding
skips it, waits until screen readers track it before its first message, clears before each message so a repeat is
heard again, and empties seven seconds after each message so a dismissed notice doesn't linger for screen readers. A
page-level live region can't promise any of that: one inserted with its text, one hidden behind a dialog, or one only
a frame old when its notice arrives goes unannounced. Errors announce themselves (`FloatingAlert` gives them
`role="alert"`).

**Leading to a field's error:** a message that appears under a field isn't reliably read out. When a form is sent and
refused for what a field holds, `useFirstErrorFocus` (`@/hooks/auth/useFirstErrorFocus`) moves focus to the first field
with an error, and `FormField` has its error describe it by then. If focus is there already, the hook announces the
error instead.

**Code example:**

```tsx
// In the form's card, above the form; screen readers hear it through the app's live region
useEffect(() => {
  if (notice) announce(notice);
}, [notice]);

<AuthFormCard>
  {notice && (
    <Box w="full" mb={6}>
      <FloatingAlert status="success" onDismiss={...}>
        {notice}
      </FloatingAlert>
    </Box>
  )}
  <form>...</form>
</AuthFormCard>
```

**Auth-specific guidance:**

- The sign-in card shows one alert at a time: errors, email verification with its resend action (which reports its
  result in place), and the notices a visitor arrives with (account created, email verified, signed out, session
  expired, password reset)
- WCAG: `FloatingAlert` gives errors `role="alert"` (assertive); each notice and verification message is announced
  through the app's live region as it shows. Alerts are dismissible via close button
- Notices clear when the visitor types or dismisses them; field validation clears only an error alert
- Resending shows "Sending a new verification email..." until its result, which replaces the verification alert only
  while that alert still shows
- The email-verified and password-reset notices are heard while their dialog is still open, since the live region
  sits outside the dialog's page hiding
- A password reset that signs the visitor in confirms with a toast: they land on Home, where nothing else shows it

**Edge cases:**

- If user needs to reference the message while fixing something, prefer Alert

---

## Building Interactive Elements

Interactive elements include links, form fields, focus states, and highlighted content.

### Links and Interactive Text

**Standard link pattern:**

```tsx
<Link
  color="tertiary"
  textDecoration="underline"
  textDecorationThickness="1px"  // Browser default, explicit for consistency
  textUnderlineOffset="2px"
  _hover={{ color: "tertiary-hover" }}
  _active={{ color: "tertiary-active" }}
  _focus={{
    outline: "2px solid",
    outlineColor: "ring",
    outlineOffset: "2px",
  }}
>
  Already have an account? Sign in
</Link>
```

**Tokens:**

- Default: `tertiary` (foreground token for interactive text)
- Hover: `tertiary-hover` (brighter/more saturated)
- Active: `tertiary-active` (pressed state)
- Focus: `ring` (keyboard navigation indicator)

**Why underline?** Accessibility best practice - color alone is insufficient for color-blind users (WCAG guideline).
Uses browser default 1px thickness for clean appearance.

### React Router Integration

**For navigation links in React Router applications**, use the `TextLink` component that wraps React Router's `Link` with
Chakra semantic tokens:

```tsx
import { TextLink } from "@/components/common";

// Basic navigation link
<TextLink to="/movies">Browse Movies</TextLink>

// With custom color override
<TextLink to="/watchlist" color="primary">Watchlist</TextLink>

// With additional Chakra props
<TextLink to="/library" fontSize="lg" fontWeight="bold">
  Library
</TextLink>
```

**Component location:** `frontend/src/components/common/TextLink.tsx`

**Why use TextLink instead of raw React Router Link?**

- ✅ Automatic semantic token integration (`tertiary`, `tertiary-hover`)
- ✅ Consistent underline patterns across the application
- ✅ Proper focus states for keyboard navigation (`ring` token)
- ✅ Theme-aware styling (adapts to all themes automatically)
- ✅ Cleaner syntax than manual Chakra Link wrapper

**Pattern implementation:**

```tsx
// TextLink uses Chakra's asChild composition pattern
<ChakraLink asChild color="tertiary" _hover={{ color: "tertiary-hover" }} ...>
  <RouterLink to={path}>{children}</RouterLink>
</ChakraLink>
```

**Top-bar links** use foreground text, an accent current-page underline, and a keyboard ring:

```tsx
// Top-bar navigation links
<ChakraLink asChild color="foreground"
  textDecoration={isCurrent ? "underline" : "none"}
  textDecorationColor="tertiary" textDecorationThickness="2px"
  textUnderlineOffset="6px"
  _focusVisible={{ outlineWidth: "2px", outlineStyle: "solid", outlineColor: "ring", outlineOffset: "2px" }}>
  <RouterLink to="/browse" aria-current={isCurrent ? "page" : undefined}>Explore</RouterLink>
</ChakraLink>
```

**When to use TextLink:**

✅ **Inline text links** - Navigation links that should look like hyperlinks:

```tsx
<TextLink to="/watchlist">View your Watchlist</TextLink>
```

✅ **Standalone navigation text** - When you want full link styling (underline, color, focus):

```tsx
<TextLink to="/library" fontSize="lg" fontWeight="bold">
  Library
</TextLink>
```

✅ **A link in the color of the text around it** - Set `color`, and keep the underline, which is what shows a phone that
the words open something. Film titles in History and people's names on the film page are drawn this way:

```tsx
<Text color="on-muted">
  Directed by <TextLink to={`/person/${id}`} color="foreground">{name}</TextLink>
</Text>
```

**When NOT to use TextLink:**

❌ **Wrapping buttons** - Buttons have their own styles, don't need link styling:

```tsx
// ❌ Wrong: TextLink conflicts with button styles
<TextLink to="/movies"><Button>Browse</Button></TextLink>

// ✅ Correct: Use Link directly without decoration
import { Link } from "react-router-dom";
<Link to="/movies" style={{ textDecoration: "none" }}>
  <Button>Browse</Button>
</Link>
```

❌ **Block navigation** - Cards, posters, complex layouts need block display:

```tsx
// ❌ Wrong: TextLink is inline, breaks layout
<TextLink to={`/movie/${id}`}>
  <Card>
    <Image src={poster} />
    <Text>{title}</Text>
  </Card>
</TextLink>

// ✅ Correct: Use Link with display: block
import { Link } from "react-router-dom";
<Link to={`/movie/${id}`} style={{ display: "block", textDecoration: "none" }}>
  <Card>
    <Image src={poster} />
    <Text>{title}</Text>
  </Card>
</Link>
```

**Logo and brand links** keep their keyboard ring without an underline:

```tsx
<ChakraLink asChild aria-label="CineXplorer" color="foreground" textDecoration="none"
  _focusVisible={{ outlineWidth: "2px", outlineStyle: "solid", outlineColor: "ring", outlineOffset: "2px" }}>
  <RouterLink to="/">
    <CineXplorerName w="10.125rem" />
  </RouterLink>
</ChakraLink>
```

`Wordmark` draws the site's name (`CineXplorerName`) and, where the narrow bar has no room for it, its mark, a joined CX
(`CineXplorerMark`). Both are hidden from assistive technology, so the link carries the name. The letters take
`foreground` and the X's three stripes take `beam-red`, `beam-green` and `beam-blue`, the same in every palette.

On the narrow bars' see-through surface those stripes, and only those, may fall below 3:1. The rest of either drawing
identifies the link and keeps `foreground`'s contrast: the other letters, the C of the mark, and the X's falling arm and
the foot of its rising one (ADR-076).

❌ **External links** - Use Chakra Link for external URLs:

```tsx
<Link href="https://example.com" isExternal>External Site</Link>
```

**Decision tree:**

1. Is it an inline text link that should look like a hyperlink? → **Use TextLink**
2. Does it wrap a button? → **Use Link with `textDecoration: "none"`**
3. Does it need block display? → **Use Link with `display: "block", textDecoration: "none"`**
4. Should it have the color of the text around it? → **Use TextLink with `color` set**
5. Is it external? → **Use Chakra `<Link href isExternal>`**

### Focus Indicators

**Focus indicators vary by component type** (per ADR-015):

**Text Inputs (Input, Textarea, NumberInput): Border-only**

```tsx
<Input
  borderColor="border-strong-01"
  css={{
    "&:hover:not(:focus)": {
      borderColor: "var(--chakra-colors-border-strong-02)"
    },
    "&:focus": {
      borderColor: "var(--chakra-colors-tertiary)"
    }
  }}
/>
```

- **No outline ring** - Border color change to `tertiary` is sufficient
- Matches industry patterns (GitHub, Google, Linear)
- Meets WCAG 2.4.7 and 2.4.13 requirements

**Buttons, Links: Keyboard-only outline rings**

```tsx
<Button
  _focusVisible={{
    outline: "2px solid",
    outlineColor: "ring",
    outlineOffset: "2px",
  }}
>
  Submit
</Button>
```

- **Outline ring appears only for keyboard focus** (Tab key), not mouse clicks
- CSS `:focus-visible` handles this automatically for action/button-like components

**Token:**

- `ring` - Focus ring color (maps to `tertiary` in all themes for visual consistency)

**Rules:**

- **Text inputs and Select.Trigger:** Use border color change only (no outline ring)
- **Buttons and action elements:** Use `_focusVisible` for keyboard-only outline rings
- Always use `ring` token (not custom colors) for outline rings
- Minimum 2px outline width with 2px offset

**WCAG Compliance:**

- **WCAG 2.4.7 (Focus Visible - Level AA):** All components have visible focus indicators
- **WCAG 2.4.13 (Focus Appearance - Level AAA):** Focus changes have ≥3:1 contrast, 2px minimum thickness

**See also:** ADR-015 (Use Border-Only Focus Indicators for Text Inputs)

### Form Inputs

Use `StyledInput` and `StyledTextarea` wrapper components for text inputs with automatic border-only focus indicators.

```tsx
import { StyledInput, StyledTextarea } from "@/components/common";

<StyledInput placeholder="Email address" />
<StyledTextarea placeholder="Enter description..." />
```

**Field fills (ADR-065):** a field fills with the token for the surface it sits on:

| Field sits on            | Fill            | Light mode fill          | Dark mode fill |
|--------------------------|-----------------|--------------------------|----------------|
| The page (`background`)  | `field-01`      | `layer-01`               | `background`   |
| `layer-01` (the default) | `field-02`      | `layer-02`               | `layer-01`     |
| `layer-02`               | `field-03`      | `layer-03`               | `layer-02`     |

In light mode a field takes the layer one step above its surface. In dark mode it takes its surface's color.
The fill doesn't change a field's border, which follows Layer-Aware Border
Tokens below: on `layer-01`, `border-strong-01` at rest and `border-strong-02` on hover. A field that has
a hover replaces its fill with the `tertiary/8` tint over the surface; a disabled field keeps its fill.

The wrappers and the input, textarea, combobox, select and checkbox recipes fill with `field-02`, since most fields
sit on panels, dialogs and the nav bar. A field elsewhere sets its fill from the `FieldFill` type in
`@/theme/field-fill`. In light mode `field-02` is the page's own color, so a field on the page needs `field-01`.
Explore's From and To selects fill with `field-03` and use `border-strong-02` at rest and `tertiary` for keyboard
focus. The named menus start with Any and leave out choices that cross the other end of the range. A closed menu
can open and highlight a match without applying it. The list opens towards the greater room and scrolls within
`min(var(--available-height), 70dvh)`. It mounts inside its dialog, outside the scrolling rows. Sort shares the
list height limit.

**What the wrapper provides:**

- Border-only focus indicators (no outline rings)
- The `field-02` fill, for fields on `layer-01` surfaces
- Hover state with a stronger border and the tint over the surface (consistent with button patterns)
- All interaction states handled automatically

**Why wrappers instead of recipes?** Text input patterns require `:hover:not(:focus)` pseudo-selectors that Chakra UI v3
recipes cannot express.

**WCAG compliance:** Meets 2.4.7 (Focus Visible) and 2.4.13 (Focus Appearance) via border color change (see ADR-015)
**See also:** `.arc/reference/adr/adr-015-use-border-only-focus-indicators-for-text-inputs.md`

### Select/Dropdown

Select components use Chakra UI v3 recipes. The recipe handles all styling automatically - just use the standard
Chakra Select component structure.

```tsx
<Select.Root collection={selectCollection} value={value} onValueChange={onChange}>
  <Select.Trigger>
    <Select.ValueText placeholder="Select option" />
    <Select.Indicator />
  </Select.Trigger>
  <Select.Positioner>
    <Select.Content>
      {collection.items.map((item) => (
        <Select.Item key={item.value} item={item}>
          {item.label}
          <Select.ItemIndicator />
        </Select.Item>
      ))}
    </Select.Content>
  </Select.Positioner>
</Select.Root>
```

**What the recipe provides:**

- Trigger states (the `field-02` fill at rest, border upgrade and the tint over the surface on hover,
  `border-strong-02` while open, `tertiary` border on keyboard focus), set in its default `outline` variant: Chakra's
  outline variant sets the resting and open colors, which override the same keys in base styles, and the hover and
  focus states sit beside them. A trigger that sets its own resting border outranks every recipe state, so it sets
  its hover and open borders too
- Content styling (muted background, elevated with subtle border)
- Highlighted option (keyboard or pointer) with solid `tertiary` fill and `on-tertiary` text, or an inset 2px
  solid outline in the system color `Highlight` in forced colors

**Chosen option:** add `Select.ItemIndicator` to each item. It shows a check mark on the chosen option; the recipe
draws no fill for it, since a fill would look like the highlight.

**Focus indicator pattern:** Select.Trigger uses **border-only focus** (like text inputs, not outline rings like buttons)
because Select.Trigger is semantically a form control (choose a value) not an action button. CSS `:focus-visible` correctly
matches only keyboard focus (Tab key), not mouse clicks - no JavaScript workarounds needed. The recipe suppresses outline
rings and uses border color change to `tertiary` for focus indication.

**Why custom Select (not NativeSelect)?** Browser `<select>` elements have limited styling - option colors can't be
customized and appearance varies across browsers.

**WCAG compliance:** Meets 2.4.7 (Focus Visible) via border-only focus (see ADR-015)
**Recipe reference:** `frontend/src/theme/recipes/select.ts`

### Checkboxes

Checkboxes use Chakra UI v3 recipes. The recipe handles all styling automatically.

```tsx
<Checkbox.Root checked={checked} onCheckedChange={(details) => setChecked(!!details.checked)}>
  <Checkbox.HiddenInput />
  <Checkbox.Control>
    <Checkbox.Indicator />
  </Checkbox.Control>
  <Checkbox.Label>Accept terms</Checkbox.Label>
</Checkbox.Root>
```

**What the recipe provides:**

- 2px borders (differentiates from text inputs which use 1px)
- An empty box filled with `field-02`; a box on another surface sets its fill (see Form Inputs)
- Primary background and border when checked
- Checkmark indicator with high-contrast color
- Hover states (border upgrade + subtle background tint)
- Focus ring (keyboard-only, 2px outline)

**Why 2px borders?** Visual differentiation from text inputs (different interaction model), common pattern across
design systems, better visibility for small touch targets.

**Examples:** Genre filters, multi-select forms, preference toggles

**Recipe reference:** `frontend/src/theme/recipes/checkbox.ts`

### Form Control Border Width Standards

**Industry standard border widths** (consistent across Material Design 3, IBM Carbon, GitHub Primer, and other modern
design systems):

| Component Type    | Border Width | Notes                                     |
|-------------------|--------------|-------------------------------------------|
| **Text inputs**   | 1px          | Standard across all states                |
| **Select**        | 1px          | Same as text inputs                       |
| **Textarea**      | 1px          | Same as text inputs                       |
| **Checkboxes**    | **2px**      | Thicker to differentiate from text inputs |
| **Radio buttons** | **2px**      | Thicker to differentiate from text inputs |
| **Switches**      | N/A          | Uses background colors, no visible border |

**Why 2px for checkboxes/radios?**

- Visual differentiation from text inputs (different interaction model)
- Common pattern across design systems
- Aligns with 2px stroke width in icon sets
- Better visibility for small touch targets

**Border width by state:**

- **Default**: Use widths from table above
- **Hover**: Keep same width, may change color
- **Focus**: Keep same width, add 2px outline ring with offset (see Focus Indicators section)
- **Active/Pressed**: Keep same width
- **Disabled**: Keep same width, reduce opacity

**Critical rule:** Never increase border width on state change (causes layout shift). Use outline rings for focus instead.

### Radio Buttons

Radio buttons use Chakra UI v3 recipes. The recipe handles all styling automatically.

```tsx
<RadioGroup.Root value={value} onValueChange={(e) => setValue(e.value)}>
  <VStack align="start" gap={2}>
    <RadioGroup.Item value="option1">
      <RadioGroup.ItemHiddenInput />
      <RadioGroup.ItemControl>
        <RadioGroup.ItemIndicator />
      </RadioGroup.ItemControl>
      <RadioGroup.ItemText>Option 1</RadioGroup.ItemText>
    </RadioGroup.Item>
    <RadioGroup.Item value="option2">
      <RadioGroup.ItemHiddenInput />
      <RadioGroup.ItemControl>
        <RadioGroup.ItemIndicator />
      </RadioGroup.ItemControl>
      <RadioGroup.ItemText>Option 2</RadioGroup.ItemText>
    </RadioGroup.Item>
  </VStack>
</RadioGroup.Root>
```

**What the recipe provides:**

- 2px borders (identical to checkboxes - differentiates from text inputs)
- Primary background and border when selected
- Inner dot indicator with high-contrast color (50% sizing for visibility)
- Hover states (border upgrade + subtle background tint)
- Focus ring (keyboard-only, 2px outline)

**Critical:** Must include `<RadioGroup.ItemIndicator />` as child of `ItemControl` for the dot to render when selected.

**Examples:** Single-choice options, filter modes, settings selections

**Recipe reference:** `frontend/src/theme/recipes/radio.ts`

### Switches/Toggles

Switches use Chakra UI v3 recipes. The recipe handles all styling automatically.

```tsx
<Switch.Root checked={enabled} onCheckedChange={(e) => setEnabled(!!e.checked)}>
  <Switch.HiddenInput />
  <Switch.Control>
    <Switch.Thumb />
  </Switch.Control>
  <Text fontSize="sm">Enable feature</Text>
</Switch.Root>
```

**What the recipe provides:**

- Track (control) background: Secondary when off, primary when on (uses secondary instead of muted for better disabled visibility)
- Thumb background: Consistent background color (contrasts with track in both states)
- Thumb position animation (left/right reinforces on/off state)
- Focus ring (keyboard-only, 2px outline)
- No visible borders (relies on background color contrast)

**Visual feedback:** Track color change (secondary → primary) signals state transition, thumb position reinforces the change.

**Examples:** Feature toggles, boolean settings, enable/disable controls

**Recipe reference:** `frontend/src/theme/recipes/switch.ts`

---

## Building Movie-Specific UI

CineXplorer extends the base semantic token system with movie app-specific tokens.

### Movie Ratings

**TMDB Community Scores:**

`MovieUserScore` displays a `foreground` number and an 8px decorative dot at ten or more votes. The displayed value,
rounded to one decimal, determines the dot's color: `success` from 7.5, `foreground` from 5.0 through 7.4, and
`destructive` below 5.0. On cards the score sits directly on the page, with a plain dash below ten votes. The detailed
presentation on the film page uses a `border-subtle-01` outline for a score with a dot and a filled `badge` / `on-badge`
chip below ten votes. It shows the average and vote count, or “Not yet rated” without votes.

```tsx
<MovieUserScore score={8.2} voteCount={1500} />
<MovieUserScore score={6.5} voteCount={1500} />
<MovieUserScore score={4.1} voteCount={1500} />
<MovieUserScore score={6.2} voteCount={4} presentation="detailed" />
```

The dot is hidden from assistive technology. Both presentations have a title and a visually hidden explanation.

**User Personal Ratings:**

`RatingStars` shows a user's 1–10 rating as earned gold half stars on a five-star scale. A rating of 7 shows
3.5 stars, with no empty outlines. It uses `imdb-gold`, with extra small (`xs`) for the metadata line, small (`sm`,
default) and large (`lg`) sizes. The same gold colors the card's filled heart, eye or bookmark when that mark is shown.
It is one non-interactive image named "Rated 3.5 out of 5 stars", takes no focus, and renders nothing without a rating.
`RewatchIcon` is a circular-arrow image named "Rewatch", inheriting the surrounding text color.

```tsx
<RatingStars rating={7} />
<RatingStars rating={8} size="lg" />
<RewatchIcon />
```

`MovieUserScore` displays TMDB scores; user ratings use `RatingStars`.

### Film Marks and Rating Controls

`FilmPanel` uses one button per mark, with the icon in an `ActionCircle` above its label. The circle and icon use
gold for an active mark. An inactive circle uses a faint foreground tint that deepens on hover. The label always
uses `foreground`. Review or log uses the inactive circle in the pop-up. The pop-up and the card's touch menu can
wrap their marks to two rows. On the card's hover bar and the film pop-up opener, the active icon alone turns gold.

A rated or logged film keeps the gold Watched eye. The control exposes why it stays watched to assistive technology
and explains it when pressed in the film controls. Interactive empty stars are outlines. The film pop-up draws
40px stars with 48px square targets. In the panel under the poster, stars draw at 32px, with 40×48px targets
where the primary pointer cannot hover. The stars stay at full strength for signed-out visitors.

See [ADR-071](../../../adr/adr-071-turn-a-films-marks-gold-when-they-are-on.md).

### Genre Tags and Badges

**Neutral badges for categorization:**

```tsx
<HStack>
  <Badge variant="neutral">Action</Badge>
  <Badge variant="neutral">Sci-Fi</Badge>
  <Badge variant="neutral">PG-13</Badge>
</HStack>
```

**Tokens:** Uses Badge recipe with `neutral` variant (recipe handles `badge` / `on-badge` tokens automatically)

**Use cases:** Genre tags, content ratings, film page scores below ten TMDB votes, non-semantic labels

**Distinction:**

- `neutral` variant - Neutral categorization (genre, content rating) and the film page's few-vote score chip
- Status variants - Semantic feedback (success, warning, error)

### Controls Over a Poster

**The touch menu's button draws its dots in `on-backdrop` over `backdrop`,** a 70% black overlay, so they stay readable
on any poster:

```tsx
<Box bg="backdrop" color="on-backdrop" borderRadius="full">
  <LuEllipsis />
</Box>
```

**The badge a mark shows on its poster** (`MarkBadge`) uses the same pair, with the icon of a mark that is on in
`imdb-gold`. It carries the `dark` class, so it takes the dark mode's bright gold in either mode.

**Tokens:** `backdrop` / `on-backdrop`, and `imdb-gold`. The contrast check judges them painted over the overlay over
white, the lightest poster, at the 3:1 that non-text marks need.

**Use cases:** The card's touch menu button and the mark's badge. The hover bar and the list action sit on solid
`popover` instead.

### Drag and Drop Interactions

Next Up and Favorites use surface-free poster cards in their rows. A dragged poster card is raised above its neighbors.
Arrange uses list items with a `layer-01` resting surface and `drag-active` during the drag.

```tsx
<Box
  as="ol"
  css={{
    "& > li": { bg: "layer-01" },
    "& > li[data-dragging]": { zIndex: "docked", bg: "drag-active" },
  }}
>
  <li>A film in Arrange</li>
</Box>
```

The theme debug page also demonstrates `drag-active` with `on-secondary` and `drop-zone` with `foreground` as token
swatches.

---

## Building Pages That Load

A page opens in one step: it holds its height while it waits, and nothing in it jumps or pops in. See
[ADR-081](../../../adr/adr-081-open-pages-in-one-step-and-ask-for-a-film-early.md).

### How a Page Waits

**A page waits while its own first read has brought neither data nor an error,** being offline included. Read that from
the query's `isPending`. Its `isLoading` turns false when the browser is offline, and the page would then say it is empty.

- **A page with no placeholders** draws `LoadingContent`. It keeps `100svh` below the top bar, so the footer stays out
  of view, and stands at the top of the page. It is empty for a second. Then a spinner fades in and its `message` is
  said once through the live region. The spinner stands in the middle, or higher where the bottom bar would lie over it.
  A person's stays below the page's Back link, so in a very short window the bar still covers it. The film page places
  its own: in the middle of the room between the bars until it has a title to show, and with one, under it, or above it
  in a window with too little height for that. In a short upright window, browser text under 16px or a title of about
  100 characters can still leave it behind the bottom bar. It has a round of the page's color behind it, since the
  still's room is dark in a light palette too
- **A list** draws placeholders the size of what is coming, inside a wrapper at least `100svh` tall, with no spinner
- **An empty message** shows only once the read has succeeded (`isSuccess`)

```tsx
if (query.isPending) return <LoadingContent message="Loading person" />;
```

The second covers the page's whole wait, however many components it passes through, so each of them can draw
`LoadingContent` without counting for itself. A page that needs a Back link above the area draws the area in
`DetailPageFrame`, inside `HeldPageContent`.

**A page that returns a visitor to a place** stands at its top while it waits, and goes to the place once its content is
in.

### How Late Content Comes In

**A new page fades in once.** `PageFade`, around every page in `BaseLayout`, does it, so a page adds nothing of its own.
A return, by the browser or by a Back link, shows at once. What takes an empty area's place fades in, and what takes
placeholders' place doesn't.

- **Part of a page can be left out of the fade after a wait,** such as a Back link that was there all along: put the rest
  inside `HeldPageContent`, `LoadingContent` included. That part fades in as the page opens instead, by the ref in
  `ShownWhileWaiting`. A page in `DetailPageFrame` gets that ref on its Back link, and puts what it waits for in
  `HeldPageContent` itself, as `PersonPage` does, or the link would fade again
- **A page that fades its own parts** calls `useOpensPage`, and `PageFade` leaves it alone

**Times come from `theme/page-motion.ts`,** never from a component:

| What | Time |
| --- | --- |
| A page, and what takes an empty area's place | `pageMotion.pageFade`, 200ms |
| A picture | `pageMotion.pictureFade`, 400ms |
| A pressed poster going to its place | `pageMotion.posterTravel`, 240ms |

Fade with `Element.animate`, which leaves no style behind, and ask `prefersReducedMotion()` first. With reduced motion on,
nothing fades or moves, placeholders don't pulse, and a spinner still turns.

### Pictures from TMDB

**Every picture from TMDB goes through `TmdbPicture`,** never Chakra's `Image`. It draws a plain box first and fades the
picture in once it has loaded. A picture this tab has already shown is there at once. Two copies that load together both
fade in.

```tsx
<TmdbPicture
  src={film.poster_path ? `https://image.tmdb.org/t/p/w92${film.poster_path}` : undefined}
  alt=""
  boxProps={{ w: "12", aspectRatio: "2 / 3", borderRadius: "sm" }}
  fallback={<PosterPlaceholder w="full" h="full" aria-hidden="true" />}
/>
```

- **Size and corners go on the box** (`boxProps`), so nothing moves when the picture comes. Give it a width and the
  picture's `aspectRatio`, or two sizes the theme has. Its color is `layer-02` unless the owner gives another
- **`fallback` is what a missing or failed picture leaves.** Without one the box stays, empty
- **`onShow` and `onError`** tell the owner, for a caption that comes with the picture or a layout that does without it
- **In a component test,** jsdom loads no picture: call `loadPicture` from `tests/helpers/picture.ts` first

---

## Common Patterns

Reusable patterns for interaction states, opacity overlays, and responsive design.

### Interaction State Philosophy

The recipes use opacity overlays from Material Design 3 (ADR-009, ADR-016). Solid and subtle buttons use
interaction colors derived for each palette. The secondary button uses `button-secondary-hover` and
`button-secondary-pressed`, with the label checked over the page background and `layer-01`. A palette
can adjust these fills and the label shade to keep text readable and differentiate hover from press.

The outline recipe specifies an 8% primary hover tint and a 12% active tint. The ghost recipe uses an 8% tertiary tint
on hover and signals press through the text color. Focus indicators use the `ring` token.

### Surface Hover Pattern

Menu items use a solid `tertiary` highlight with `on-tertiary` text through `_highlighted`, covering keyboard
and pointer navigation alike. In forced colors, the highlighted item has an inset 2px solid outline in the system
color `Highlight`.

**For interactive surfaces** (cards and selectable list items):

```tsx
<Box
  bg="layer-01"
  _hover={{ bg: "layer-hover-01" }}
  _active={{ bg: "layer-active-01" }}
  cursor="pointer"
>
  Hoverable surface
</Box>
```

**Tokens:**

- Base: `layer-01` (or `layer-02`)
- Hover: `layer-hover-01`
- Active: `layer-active-01`

### Selected State Pattern

**For selectable items:**

```tsx
<Box
  bg={isSelected ? "layer-selected-01" : "layer-01"}
  _hover={{ bg: isSelected ? "layer-selected-01" : "layer-hover-01" }}
>
  {isSelected ? "Selected" : "Not selected"}
</Box>
```

**Rule:** Prevent hover state on selected items (selected state is more pronounced than hover).

### Opacity Modifier Reference

Use the recipe's interaction colors so each palette can keep its text readable.

- **Layers:** use `layer-hover-01`, `layer-selected-01` and `layer-active-01` on `layer-01`. Use the
  corresponding roles ending in `-02` on `layer-02`.
- **Solid buttons:** use `primary-hover` and `primary-active`. The adapter supplies both colors.
- **Subtle buttons:** the plain recipe uses `secondary-hover` while hovered, including during a pointer press.
- **Secondary buttons:** use `button-secondary-hover` and `button-secondary-pressed` over the page or dialog surface.
- **Focus and drag:** use `ring` for a focus outline and `drag-active` for drag feedback.

Disabled opacity comes from each recipe. For example, the radio recipe uses 38%.

### Card Elevation Pattern

**Content card with hover elevation change:**

```tsx
<Card
  bg="layer-01"
  boxShadow="shadow-sm"
  _hover={{
    bg: "layer-hover-01",
    boxShadow: "shadow-md",
    transform: "translateY(-2px)",
  }}
  transition="all 0.2s"
>
  Content card
</Card>
```

**Combines:** Background change + shadow increase + subtle lift

Film poster cards sit directly on the page. On hover, the poster frame gains an inset `tertiary` outline and the
artwork zooms inside it when motion is allowed.

---

## Common Mistakes and Anti-Patterns

Quick reference for violations found during comprehensive audit (Phase 7.1 - Nov 2025). These represent the most
common mistakes made when implementing semantic tokens.

### React Router Link Integration

**❌ Wrong: React Router Link with inline styles**

```tsx
import { Link } from "react-router-dom";

<Link to="/movies" style={{ textDecoration: "none", color: "inherit" }}>
  Browse Movies
</Link>
```

**✅ Correct: Use TextLink component**

```tsx
import { TextLink } from "@/components/common";

<TextLink to="/movies">Browse Movies</TextLink>
```

**Why it matters:** Inline styles bypass the semantic token system entirely, creating theme inconsistencies and breaking
accessibility patterns (proper underlines, focus states).

**See also:** [React Router Integration](#react-router-integration) section for full TextLink documentation.

### Custom Focus States

**❌ Wrong: Inline focus styling**

```tsx
<Input
  _focus={{
    borderColor: "tertiary",
    outline: "2px solid",
    outlineColor: "ring",
    outlineOffset: "2px"
  }}
/>
```

**✅ Correct: Use StyledInput wrapper**

```tsx
import { StyledInput } from "@/components/common";

<StyledInput placeholder="Email" />
```

**Why it matters:** StyledInput encapsulates ADR-015 border-only focus pattern and ensures consistent focus behavior
across all form inputs. Inline focus styling bypasses centralized implementation and risks inconsistency.

### Removed Token Aliases

**❌ Wrong: Removed dotted aliases**

```tsx
<Text color="text.secondary">Secondary text</Text>
<Input borderColor="border.subtle" />
<Box bg="background.subItem">Hover state</Box>
```

**✅ Correct: Canonical semantic tokens**

```tsx
<Text color="on-muted">Secondary text</Text>
<Input borderColor="border-strong-01" />  {/* On layer-01 */}
<Box bg="layer-hover-01">Hover state</Box>  {/* or tertiary/8 for hover */}
```

**Why it matters:** The dotted aliases were removed and define no runtime colors. Use the canonical roles
so every reference resolves to the active theme.

**Removed → Canonical mappings:**

- `text.secondary` → `on-muted`
- `border.subtle` → `border-strong-01` (for form controls on layer-01) or `border-subtle-01` (for decorative dividers)
- `background.subItem` → `layer-hover-01` (surface hover) or `tertiary/8` (opacity hover)
- `tertiary.primary` → `tertiary` (color) or `ring` (focus indicator)

### Recipe Override Behavior (Chakra v3)

**Principle:** In Chakra v3, adding inline style props to slot components overrides recipe pseudo-selectors.

**❌ Wrong: Inline props without pseudo-selectors**

```tsx
// Recipe provides _focusVisible, but inline props block it
<Select.Trigger
  w="200px"
  fontSize="14px"
  borderColor="border-strong-01"
>
  <Select.ValueText />
</Select.Trigger>
// Result: No focus indicator on keyboard focus!
```

**✅ Correct: Include pseudo-selectors when using inline props**

```tsx
<Select.Trigger
  w="200px"
  fontSize="14px"
  borderColor="border-strong-01"
  _hover={{
    borderColor: "border-strong-02",
    bg: "tertiary/8",
    // _hover outranks _focusVisible, so keyboard focus repeats its border and fill here
    _focusVisible: { borderColor: "tertiary", bg: "field-02" },
  }}
  _expanded={{ borderColor: "border-strong-02" }}
  _focusVisible={{ borderColor: "tertiary", outline: "none" }}
>
  <Select.ValueText />
</Select.Trigger>
```

**Or: Use no inline props to get full recipe styling**

```tsx
// Recipe provides all states automatically
<Select.Trigger>
  <Select.ValueText />
</Select.Trigger>
```

**Why this happens:** Chakra v3's slot recipe system applies base styles and pseudo-selectors as a unit. When you add
inline style props, they take precedence and the recipe's pseudo-selectors (`_hover`, `_focusVisible`, `_active`, etc.)
are not inherited.

**Affected components:** Any slot-based component using recipes:

- `Select.Trigger`, `Select.Content`, `Select.Item`
- `Checkbox.Control`
- `RadioGroup.ItemControl`
- `Switch.Control`
- Other slot components

**Rule of thumb:** If you add ANY inline style props to a slot component, you must also add all pseudo-selectors you
need. Check the recipe file for the states you need to replicate.

### Layer-Aware Border Tokens

**Principle:** Forms and structural borders match their background layer for proper visual hierarchy.

**❌ Wrong: Using generic tokens without layer context**

```tsx
<Input borderColor="input" />  {/* Generic, doesn't exist */}
<Input />  {/* No explicit border, relies on default which may not be visible */}
```

**✅ Correct: Use layer-appropriate border-strong tokens**

```tsx
{/* Forms on layer-01 background */}
<Box bg="layer-01">
  <Input borderColor="border-strong-01" />
  <Checkbox borderColor="border-strong-01" />
</Box>

{/* Forms on layer-02 background: fields fill with field-03 */}
<Box bg="layer-02">
  <Input bg="field-03" borderColor="border-strong-02" />
  {/* its own resting border outranks the recipe's states, so it sets them too */}
  <Select.Trigger
    bg="field-03"
    borderColor="border-strong-02"
    _hover={{
      borderColor: "border-strong-03",
      _focusVisible: { borderColor: "tertiary" },
    }}
    _expanded={{ borderColor: "border-strong-03" }}
    _focusVisible={{ borderColor: "tertiary", outline: "none" }}
  />
</Box>

{/* Interactive controls (buttons) */}
<Button variant="outline" borderColor="button-outline" />
```

**Why it matters:** Layer-aware borders create visual cohesion. Forms visually belong to their background surface, with
borders that provide appropriate contrast for their specific layer. Generic tokens without layer context
don't exist in the UnifiedTheme interface and should be avoided.

**Border Token Decision Tree:**

- **Form controls** (Input, Checkbox, Select, etc.) → `border-strong-01` (on layer-01) or `border-strong-02` (on layer-02)
- **Structural containers** (cards, panels, sidebars) → `border-strong-01/02/03` (match surface layer)
- **Interactive controls** (outline buttons) → `button-outline`
- **Decorative dividers** (separators, horizontal rules) → `border-subtle-01` (layer-01) or `border-subtle-02` (layer-02)

**Border hierarchy for forms on layer-01:**

- **Default:** `border-strong-01` (base form border)
- **Hover:** `border-strong-02` (increased emphasis)
- **Focus:** `tertiary` (accent color for active state)

---

## Related Documentation

**For color token reference:**

- [Color Token System](./strategy-color-tokens.md) - Token naming, accessibility standards, token architecture
- [Layout Token Strategy](./strategy-layout-tokens.md) - Structural dimensions, z-index

**For recipe implementation:**

- `frontend/src/theme/recipes/button.ts` - Button variants and interaction states
- `frontend/src/theme/recipes/alert.ts` - Alert status indicators
- `frontend/src/theme/recipes/badge.ts` - Badge variants
- `frontend/src/theme/recipes/select.ts` - Select dropdown styling
- `frontend/src/theme/recipes/checkbox.ts` - Checkbox styling
- `frontend/src/theme/recipes/radio.ts` - Radio button styling
- `frontend/src/theme/recipes/switch.ts` - Switch/toggle styling

**For wrapper components:**

- `frontend/src/components/common/StyledInput.tsx` - Text input wrapper
- `frontend/src/components/common/StyledTextarea.tsx` - Textarea wrapper
- `frontend/src/components/common/TextLink.tsx` - React Router link wrapper
- `frontend/src/components/layout/LoadingContent.tsx` - What a waiting page shows
- `frontend/src/components/layout/PageFade.tsx` - How a page and what it waited for fade in
- `frontend/src/components/movie/TmdbPicture.tsx` - Pictures from TMDB

**For architectural context:**

- ADR-005: Unified Theme Adapter Layer (adapter architecture)
- ADR-006: Adopt Carbon Layer Elevation Standard (layer system)
- ADR-008: Adopt Carbon Light Alternating Layers (light mode pattern)
- ADR-009: Use Material Design Opacity Overlays (interaction states)
- ADR-012: Separate Button Pattern Semantics (button helper tokens)
- ADR-015: Use Border-Only Focus Indicators for Text Inputs
- ADR-016: Improve Interaction State Contrast (12%/16% opacity values)

**For implementation:**

- `frontend/src/theme/color/types.ts` - UnifiedTheme interface (source of truth)
- `frontend/src/theme/color/adapters/*.ts` - Theme adapter implementations
- `/theme-debug` page - Visual validation of all themes and tokens

---

**Version History:**

- v1.0 (2025-11-17): Initial split from strategy-semantic-tokens.md v2.2. Focused on component building patterns,
  recipes, and wrappers. Color token reference, accessibility standards, and developer quick reference moved to
  strategy-color-tokens.md.
