# Color Token System

**Version:** 1.0 | **Updated:** 2025-11-17 | **Status:** Active

## Purpose

Reference for CineXplorer's color token system: naming conventions, accessibility standards, and quick lookup.
Organized for quick lookups when implementing components or validating token usage.

**Use this when:**

- Understanding token naming conventions (`on-*` prefix, semantic hierarchy)
- Validating WCAG contrast requirements
- Looking up token availability across themes
- Understanding brand vs UI color distinction
- Quick reference for "which token should I use?"

**For component building patterns:**

- **Component styling**: See [Component Styling Strategy](./strategy-component-styling.md)
- **Layout dimensions**: See [Layout Token Strategy](./strategy-layout-tokens.md)
- **Architectural decisions**: See ADRs 005-016 in `.arc/reference/adr/`

**Not covered here:**

- How to build specific components (see Component Styling Strategy)
- Recipe implementation details (see recipe files in `frontend/src/theme/recipes/`)
- Theme implementation (see ADR-005: Unified Theme Adapter Layer)
- Adding new themes (see theme adapter files in `frontend/src/theme/color/adapters/`)

---

## Table of Contents

1. [Token Naming Conventions](#token-naming-conventions)
2. [UnifiedTheme Interface Reference](#unifiedtheme-interface-reference)
    - [Chakra's Own Tokens](#chakras-own-tokens)
3. [Text Color Semantics](#text-color-semantics)
4. [Brand Identity](#brand-identity)
5. [Accessibility Standards](#accessibility-standards)
6. [Developer Quick Reference](#developer-quick-reference)
7. [Related Documentation](#related-documentation)

---

## Token Naming Conventions

CineXplorer uses Material Design 3's `on-*` naming convention for foreground tokens paired with colored backgrounds
(adopted in ADR-011).

### The `on-*` Prefix Pattern

**Core principle:** `on-{color}` indicates "text/content that goes ON a colored background"

```tsx
// ✅ Correct: on-* naming
<Badge bg="success" color="on-success">Active</Badge>
<Button bg="primary" color="on-primary">Save</Button>
<Box bg="destructive" color="on-destructive">Error</Box>

// ❌ Removed: -foreground suffix; use on-success instead
<Badge bg="success" color="success-foreground">Active</Badge>
```

**All foreground tokens follow this pattern:**

- `on-primary` - Text on primary backgrounds
- `on-secondary` - Text on secondary backgrounds
- `on-tertiary` - Text on tertiary backgrounds
- `on-success` - Text on success backgrounds
- `on-warning` - Text on warning backgrounds
- `on-destructive` - Text on destructive/error backgrounds
- `on-info` - Text on info backgrounds
- `on-badge` - Text on neutral badge backgrounds
- `on-muted` - Deemphasized text on standard backgrounds
- `on-popover` - Text on popover/tooltip backgrounds
- `on-backdrop` - Dots on the card's touch menu button and the mark's badge over a poster, paired with `backdrop`
- `on-brand` / `on-brandSecondary` / `on-brandTertiary` - Text on brand backgrounds

### Removed Aliases

The old names below were removed. They define no runtime tokens; use the canonical role in the second column:

| Removed (Old)          | Canonical (Current)                        | Notes                                                 |
| ---------------------- | ------------------------------------------ | ----------------------------------------------------- |
| `accent`               | `tertiary`                                 | Hierarchy naming preferred                            |
| `accent-foreground`    | `on-tertiary`                              | on-* prefix pattern                                   |
| `primary-foreground`   | `on-primary`                               | on-* prefix pattern                                   |
| `success-foreground`   | `on-success`                               | on-* prefix pattern                                   |
| `text.secondary`       | `on-muted`                                 | Semantic clarity                                      |
| `background.subItem`   | `layer-hover-01`                           | Explicit interaction state naming                     |
| `tertiary.primary`     | `tertiary` or `ring`                       | Simplified naming                                     |

**Guidance:** Use the canonical roles. Removed aliases do not resolve to theme colors.

### Semantic Hierarchy

Tokens are organized by semantic purpose, not visual appearance:

**Structural tokens:**

- `background` / `foreground` - Base page layer
- `layer-01` / `layer-02` / `layer-03` - Elevation hierarchy
- `bar-surface` - Translucent `layer-01` for the narrow top and bottom bars and the filter bar below `lg`
- `popover` / `on-popover` - Overlay content

**Action/emphasis tokens:**

- `primary` / `on-primary` - Highest emphasis actions
- `secondary` / `on-secondary` - Secondary emphasis
- `tertiary` / `on-tertiary` - Interactive text, links, focus

**Status tokens:**

- `success` / `on-success` - Positive feedback
- `warning` / `on-warning` - Caution states
- `destructive` / `on-destructive` - Errors, critical alerts
- `info` / `on-info` - Informational messages

**Helper tokens:**

- `muted` / `on-muted` - Deemphasized content
- `badge` / `on-badge` - Neutral categorization
- `button-*` tokens - Button-specific semantic patterns
- `beam-*` tokens - The three stripes in the site's name and mark, and nothing else

**Rationale:** Semantic naming allows visual changes without breaking component contracts. "Primary" can change color
across themes while maintaining its semantic meaning as "highest emphasis action."

---

## UnifiedTheme Interface Reference

**Source of truth:** `frontend/src/theme/color/types.ts`

The `UnifiedTheme` interface defines 72 canonical tokens, including six optional roles. It serves as the contract
between themes and components.

**Interface location:** `frontend/src/theme/color/types.ts`

**Key sections:**

1. **Core Structure** (8 tokens)
    - `background`, `foreground`
    - `layer-01`, `layer-02`, `layer-03`, `bar-surface`
    - `popover`, `on-popover`

2. **Border Hierarchy** (6 tokens)
    - `border-subtle-00`, `border-subtle-01`, `border-subtle-02`
    - `border-strong-01`, `border-strong-02`, `border-strong-03`

3. **Shadows** (3 tokens)
    - `shadow-sm`, `shadow-md`, `shadow-lg`

4. **Layer Interactions** (6 tokens)
    - `layer-hover-01`, `layer-hover-02`
    - `layer-selected-01`, `layer-selected-02`
    - `layer-active-01`, `layer-active-02`

5. **Semantic Colors** (8 tokens)
    - `primary`, `on-primary`
    - `secondary`, `on-secondary`
    - `tertiary`, `on-tertiary`
    - `muted`, `on-muted`

6. **Button Patterns** (6 tokens)
    - `button-outline`, `on-button-outline`
    - `button-outline-primary`, `on-button-outline-primary`
    - `button-subtle`, `on-button-subtle`

7. **Status Colors** (8 tokens)
    - `success`, `on-success`
    - `warning`, `on-warning`
    - `destructive`, `on-destructive`
    - `info`, `on-info`

8. **Brand Colors** (6 optional tokens)
    - `brand?`, `on-brand?`
    - `brandSecondary?`, `on-brandSecondary?`
    - `brandTertiary?`, `on-brandTertiary?`

9. **Color Interactions** (6 tokens)
    - `primary-hover`, `primary-active`
    - `secondary-hover`, `secondary-active`
    - `tertiary-hover`, `tertiary-active`

10. **Movie-Specific** (5 tokens)
    - `badge`, `on-badge`
    - `drag-active`, `drop-zone`
    - `imdb-gold`

11. **UI Elements** (1 token)
    - `ring`

12. **Overlays** (2 tokens)
    - `backdrop`, `on-backdrop`

13. **Fields** (4 tokens)
    - `field-01`, `field-02`, `field-03`, `field-popover`

14. **The Site's Mark** (3 tokens)
    - `beam-red`, `beam-green`, `beam-blue`: the same in every palette, with one set for each mode (ADR-076)

15. **Removed Aliases** (no runtime tokens)
    - Use `tertiary` and the canonical `on-*` roles instead

**Total:** 72 tokens (66 required, six optional: the brand colors and their `on-*` pairs)

Each palette and mode sets the opacity of its `layer-01` color for `bar-surface`. Contrast checks cover
the foreground, icons, focus rings and current-page tint over black and white, with `layer-01` as the solid fallback.

**Adapter implementation:**

The five factories (`createMarqueeAdapter`, `createGithubAdapter`, `createCarbonAdapter`,
`createPajamasAdapter`, `createMaterialAdapter`) map their palettes to CineXplorer's semantic structure.
See `frontend/src/theme/color/adapters/*.ts` for
examples.

**Adding new tokens:**

1. Add to `UnifiedTheme` interface in `types.ts`
2. Implement in all theme adapters
3. Add to Chakra semantic tokens in `createThemeSystem()`
4. Document usage in Component Styling Strategy
5. Update this reference

### Chakra's Own Tokens

Chakra's recipes and global styles color whatever a component leaves unset with Chakra's own names. The theme
defines those names as theme roles (ADR-045; source: `frontend/src/theme/color/chakra-roles.ts`), so a default that
draws one of them renders a role in every theme and mode:

| Chakra name | Renders as |
| --- | --- |
| `bg`, `bg.subtle`, `bg.muted`, `bg.emphasized`, `bg.panel` | `background`, `layer-01`, `muted`, `layer-hover-01`, `popover` |
| `fg`, `fg.muted` | `foreground`, `on-muted` |
| `border`, `border.emphasized`, `border.subtle` | `border-strong-01`, `border-strong-02`, `border-subtle-00` |
| `fg.error`, `border.error`; `bg.error` | `destructive`; `destructive` at 10% (likewise warning, success, info) |
| `gray.focusRing` (Chakra's default focus ring) | `ring` |
| shadows `xs`/`sm`, `md`, `lg`/`xl`/`2xl` | `shadow-sm`, `shadow-md`, `shadow-lg` |

The ADR lists every name. Selected text is drawn in `foreground` on `tertiary/20`, and dialog and drawer backdrops
use `backdrop`.

**Rules:**

- Name theme roles in components; Chakra's names exist only so unstyled defaults stay in the theme.
- `border` meets 3:1 on the page and on cards, but not on overlays in some dark themes: an input on an overlay names
  `border-strong-02`.
- A project slot recipe takes its `slots` from Chakra's anatomy (`@chakra-ui/react/anatomy`), since slot lists merge
  by position.
- A color that Chakra's default variant also sets goes in that variant, since variant styles override base styles.

---

## Text Color Semantics

### Muted/Deemphasized Text

**For secondary information:**

```tsx
<VStack align="start">
  <Text color="foreground">Primary heading</Text>
  <Text color="on-muted" fontSize="sm">
    Last updated 2 hours ago
  </Text>
</VStack>
```

**Token:**

- `on-muted` - Secondary text, labels, captions, timestamps

**Distinction:**

- `foreground` - Primary text on backgrounds
- `on-muted` - Deemphasized, secondary text (not disabled - use opacity for disabled)

### Tertiary vs Accent Naming

**Canonical:** Use `tertiary` (Material Design 3-aligned). The `accent` alias was removed.

```tsx
// ✅ Preferred (canonical naming)
<Link color="tertiary">Learn more</Link>

// ❌ Removed alias; this does not resolve to a theme color
<Link color="accent">Learn more</Link>
```

**Rationale:** "Tertiary" indicates position in hierarchy (Primary > Secondary > Tertiary), while "accent" is ambiguous.
Industry trend is toward Material's naming.

---

## Brand Identity

Brand tokens represent logo/brand identity colors, separate from UI functional colors (see ADR-010).

### When to Use Brand Tokens

**Use brand tokens for:**

- Logo sections (tanuki logo, brand marks)
- Special brand moments (hero sections, marketing pages)
- Company-specific UI elements

**Do NOT use brand tokens for:**

- General component styling (use `primary`/`secondary`/`tertiary`)
- Action buttons (use `primary`)
- Interactive text (use `tertiary`)

### Brand Token System

**Available tokens (all optional):**

```tsx
// Primary brand color (logo, brand identity)
<Box bg="brand" color="on-brand">
  GitLab Logo Section
</Box>

// Secondary brand color (additional brand accents)
<Box bg="brandSecondary" color="on-brandSecondary">
  Secondary Brand Element
</Box>

// Tertiary brand color (for complex multi-color identities like GitLab tanuki)
<Box bg="brandTertiary" color="on-brandTertiary">
  Tertiary Brand Element
</Box>
```

**Tokens:**

- `brand` / `on-brand` - Primary brand identity color
- `brandSecondary` / `on-brandSecondary` - Secondary brand color
- `brandTertiary` / `on-brandTertiary` - Tertiary brand color (rare)

### Brand vs Primary Distinction

**Key principle:** Brand = identity, Primary = UI actions (may be same color)

**Example: IBM Carbon**

- `brand`: Blue (#0f62fe) - IBM identity color
- `primary`: Blue (#0f62fe) - Same color, but semantic meaning differs
- `tertiary`: Blue (#0f62fe) - Same color, used for links

All three tokens have the same visual appearance but different semantic purposes.

**Example: GitLab Pajamas**

- `brand`: Purple (#554488) - GitLab identity
- `brandSecondary`: Orange (#e24329) - Tanuki logo accent
- `primary`: Blue (#1f75cb) - UI action buttons (NOT brand color)
- `tertiary`: Purple (#7759c2) - Links (happens to be brand-aligned but semantically different)

**Example: GitHub Primer**

- `brand`: undefined - No brand color (black/white logo)
- `primary`: Green (#1f883d) - UI actions
- `tertiary`: Blue (#0969da) - Links

### Theme-Specific Availability

| Theme                   | brand             | brandSecondary   | brandTertiary     |
| ----------------------- | ----------------- | ---------------- | ----------------- |
| **Marquee**             | Brass (`primary`) | undefined        | undefined         |
| **GitHub Primer**       | undefined         | undefined        | undefined         |
| **IBM Carbon**          | Blue              | undefined        | undefined         |
| **GitLab Pajamas**      | Purple            | Orange           | Orange (darker)   |
| **Material Design 3**   | Purple            | undefined        | undefined         |

**Note:** Brand tokens are optional - not all themes have brand identity colors separate from UI colors.

---

## Accessibility Standards

All semantic tokens must meet WCAG accessibility guidelines for contrast and visibility.

### Contrast Requirements

**WCAG AA (Required for CineXplorer):**

- **Normal text:** 4.5:1 contrast ratio minimum
    - Body text, labels, descriptions
    - Most common use case

- **Large text & UI components:** 3:1 contrast ratio minimum
    - Text 18pt+ (or 14pt+ bold)
    - Borders, focus indicators, interactive element boundaries
    - Icons and graphical elements

The card's touch menu dots use white `on-backdrop` over `backdrop`, a 70% black overlay. The contrast check composites
the overlay over white, the lightest poster backing, and requires 3:1. The pair gives about 8.5:1 in that case. The
badge a mark shows on its poster uses the overlay and a gold icon, also held to 3:1.

`frontend/src/theme/color/mark-fills.ts` shares the fills for film mark circles and selectable subtle buttons.
Active marks use an `imdb-gold` icon on `imdb-gold/28`. Selected filters use that fill with a gold edge.
Inactive circles and filters use `foreground/6`, deepening to `foreground/12` on hover. Labels use
`foreground`. Contrast checks use the same fills across palettes and modes. See
[ADR-071](../../../adr/adr-071-turn-a-films-marks-gold-when-they-are-on.md).

**One exception:** the three `beam-*` stripes in the site's name and mark. They are held to 3:1 on the solid bar, but on
the narrow bars' see-through surface in dark mode they may fall below it over a near-white page. They are the mark's
color, not what identifies the link: the rest of each drawing takes `foreground` and keeps its contrast (ADR-076). No
other element or surface has this allowance.

A browser keeps each blend of see-through layers in whole channels and can round them down, which can take a pair that
just passes under its floor. The check works each pair out both ways, exact and rounded down, and counts the lesser.

**WCAG AAA (Aspirational):**

- **Normal text:** 7:1 contrast ratio
- **Large text:** 4.5:1 contrast ratio
- Provides better readability for users with low vision

### Testing Contrast

**Before using token combinations:**

1. Test foreground/background pairs with WebAIM Contrast Checker
2. Verify both light and dark mode variants
3. Document any tokens requiring adjustment
4. Prioritize text tokens (foreground, on-muted, `on-*` pairs)

**Common failures:**

- `on-muted` often fails in light mode (insufficient contrast)
- `info` backgrounds with white text in light mode
- `warning` with dark text in dark mode

### Border Contrast Requirements (WCAG SC 1.4.11)

**All border colors must meet minimum contrast:**

- **Interactive element borders:** 3:1 minimum contrast ratio with adjacent backgrounds
- **Recommended:** 4.5:1 for better visibility across all conditions
- **Applies to:** Input fields, buttons, checkboxes, radio buttons, cards with borders

**Testing Example:**

```typescript
// Light mode - checking border on white background
background: '#FFFFFF' (luminance = 1.0)
border: '#D4D4D4' (luminance ≈ 0.75)
contrast = (1.0 + 0.05) / (0.75 + 0.05) = 1.31:1 ❌ FAIL

// Need darker border for compliance
border: '#767676' (luminance ≈ 0.27)
contrast = (1.0 + 0.05) / (0.27 + 0.05) = 3.28:1 ✅ PASS
```

**Tool:** Use [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/) for validation

**Important:** Border width does NOT compensate for poor contrast. A 1px border with 4.5:1 contrast is more
accessible than a 2px border with 2:1 contrast. WCAG has no trade-off mechanism - always prioritize contrast
ratio over thickness.

**Non-interactive boundaries (cards, dividers):**

- 3:1 contrast recommended but not strictly required
- Can be more subtle since not interactive
- Use shadow as alternative if border doesn't meet contrast

### Color Alone Is Not Enough

**Never rely on color as the only means of conveying information.** Always pair color with icons, text labels, patterns,
or layout cues.

**Bad:**

```tsx
❌ <Text color="on-destructive">Error occurred</Text>
```

**Good:**

```tsx
✅ <HStack>
     <Icon name="warning" color="on-destructive" />
     <Text color="on-destructive">Error occurred</Text>
   </HStack>
```

### Focus Indicators

**Required for keyboard navigation:**

- Always visible (never `outline: none`)
- High contrast (use `ring` token)
- Sufficient size (2px minimum, 2px offset)

All interactive components use keyboard-only focus rings via recipes or wrapper components.

**WCAG 2.4.13:** Focus indicators must have ≥3:1 contrast change from unfocused state.

**See also:** [Component Styling Strategy](./strategy-component-styling.md) for focus implementation patterns

### Interactive Element Sizing

The default press area is 48×48px below `lg` or where the primary pointer cannot hover. Use `touchTarget` for a control
whose box can grow, or `pressArea()` when the visible control should keep its size. See
[Text Size and Press Areas](./strategy-layout-tokens.md#text-size-and-press-areas) for spacing and exceptions.

---

## Developer Quick Reference

Fast lookup cheat sheet for common token choices.

### By Use Case

| What are you building?   | Token(s)                                                 | Example                                                                  |
| ------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------ |
| Page background          | `background` / `foreground`                              | `<Box bg="background">`                                                  |
| Card/panel               | `layer-01` + `foreground`                                | `<Card bg="layer-01">`                                                   |
| Modal                    | `layer-02` + `foreground`                                | `<Modal.Content bg="layer-02">`                                          |
| Dropdown over modal      | `layer-03` + `foreground`                                | `<Menu.Content bg="layer-03">`                                           |
| Primary button           | `primary` / `on-primary`                                 | `<Button variant="solid">`                                               |
| Neutral outline button   | `button-outline` / `on-button-outline`                   | `<Button variant="outline">`                                             |
| Branded outline button   | `button-outline-primary` / `on-button-outline-primary`   | `<Button borderColor="button-outline-primary">`                          |
| Subtle button            | `button-subtle` / `on-button-subtle`                     | `<Button variant="subtle">`                                              |
| Ghost button             | `tertiary`                                               | `<Button variant="ghost">`                                               |
| Link/interactive text    | `tertiary` / `tertiary-hover`                            | `<Link color="tertiary" _hover={{ color: "tertiary-hover" }}>`           |
| Success alert            | `success` / `on-success`                                 | `<Alert.Root status="success">`                                          |
| Warning alert            | `warning` / `on-warning`                                 | `<Alert.Root status="warning">`                                          |
| Error alert              | `destructive` / `on-destructive`                         | `<Alert.Root status="error">`                                            |
| Info alert               | `info` / `on-info`                                       | `<Alert.Root status="info">`                                             |
| Card TMDB score (high)   | `success` dot, `foreground` number                       | `<MovieUserScore score={8.2} voteCount={10} />` (displayed ≥7.5)         |
| Card TMDB score (medium) | `foreground` dot and number                              | `<MovieUserScore score={6.5} voteCount={10} />` (displayed 5.0–7.4)      |
| Card TMDB score (low)    | `destructive` dot, `foreground` number                   | `<MovieUserScore score={4.1} voteCount={10} />` (displayed <5.0)         |
| Card TMDB score (<10)    | `foreground`                                             | `<MovieUserScore score={6.2} voteCount={4} />` (plain dash)              |
| Film page TMDB score     | `border-subtle-01` or `badge` / `on-badge`               | `<MovieUserScore score={6.2} voteCount={4} presentation="detailed" />`   |
| Stars and active marks   | `imdb-gold`                                              | `<RatingStars rating={8} />` (four earned gold stars)                    |
| Card touch menu dots     | `on-backdrop` on `backdrop`                              | `<Box bg="backdrop" color="on-backdrop"><LuEllipsis /></Box>`            |
| Active mark circle       | `imdb-gold` on `imdb-gold/28`                            | `<ActionCircle isOn><RiHeart3Fill /></ActionCircle>`                     |
| Selected subtle filter   | `imdb-gold/28` fill, `imdb-gold` edge, `foreground` text | `<Button variant="subtle" selected={true}>Rated</Button>`                |
| Genre tag                | `badge` / `on-badge`                                     | `<Badge variant="neutral">Action</Badge>`                                |
| The site's name or mark  | `foreground`, with `beam-red`, `beam-green`, `beam-blue` | `<CineXplorerName />`, `<CineXplorerMark />` (nothing else uses these)   |
| Secondary text           | `on-muted`                                               | `<Text color="on-muted">`                                                |
| Border                   | `border-strong-01`                                       | `<Card borderColor="border-strong-01">`                                  |
| Input field (layer-01)   | `border-strong-01`                                       | `<Input borderColor="border-strong-01">`                                 |
| Input field (layer-02)   | `border-strong-02`                                       | `<Input borderColor="border-strong-02">`                                 |
| Field fill on the page   | `field-01`                                               | `bg="field-01"` (Library's sort select)                                  |
| Field fill on layer-01   | `field-02`                                               | `<Input>`, `<Select.Trigger>` (the recipes' default)                     |
| Field fill on layer-02   | `field-03`                                               | `browseSelectTriggerProps("field-03")` (Explore's From and To)           |
| Field fill in a pop-up   | `field-popover`                                          | `bg="field-popover"`                                                     |
| Focus ring               | `ring`                                                   | `outlineColor="ring"`                                                    |

### Token Count by Category

**Total canonical tokens:** 72 (66 required, six optional)

**Breakdown:**

- **Core structure:** 8 (background, foreground, layer-01/02/03, bar-surface, popover pair)
- **Border hierarchy:** 6 (border-subtle-00/01/02, border-strong-01/02/03)
- **Fields:** 4 (field-01/02/03, field-popover: in light mode the layer one step above a field's surface; ADR-065)
- **Shadows:** 3 (shadow-sm/md/lg)
- **Layer interactions:** 6 (layer-hover/selected/active × 2 layers)
- **Semantic colors:** 8 (primary, secondary, tertiary, muted with `on-*` pairs)
- **Button patterns:** 6 (outline/outline-primary/subtle with `on-*` pairs)
- **Status colors:** 8 (success, warning, destructive, info with `on-*` pairs)
- **Brand colors:** 6 optional (brand/brandSecondary/brandTertiary with `on-*` pairs)
- **Color interactions:** 6 (primary/secondary/tertiary hover/active)
- **Movie-specific:** 5 (imdb-gold, badge and on-badge, drag-active, drop-zone)
- **UI elements:** 1 (ring)
- **Overlays:** 2 (backdrop and foreground pair)
- **The site's mark:** 3 (beam-red/green/blue, the same in every palette)
- **Removed aliases:** No runtime tokens, including the removed legacy `input` name

**Note:** Recipes centralize many tokens - consult recipe files for implementation details.

### Anti-Patterns to Avoid

**Never hardcode colors:**

```tsx
❌ color="red.600"
❌ bg="#4299e1"
❌ borderColor="blue.200"
❌ style={{ color: "#FF0000" }}
```

**Never use Chakra raw color tokens:**

```tsx
❌ <Text color="red.600">Error</Text>
❌ <Box bg="gray.100">Container</Box>
❌ <Badge colorScheme="blue">Info</Badge>
```

**Never bypass semantic system silently:**

```tsx
❌ // No comment explaining why
    <Box bg="#F5C518">Rating</Box>
```

**Always use semantic tokens:**

```tsx
✅ <Text color="on-destructive">Error</Text>
✅ <Box bg="muted">Container</Box>
✅ <Badge variant="info">New</Badge>
✅ <MovieUserScore score={8.2} voteCount={10} /> {/* Compact score with a success dot */}
✅ <RatingStars rating={7} /> {/* 3.5 earned stars in imdb-gold */}
```

### Quick Decision Flowchart

```
1. Status/alert? → success/warning/destructive/info + on-*
2. Button? → Check Component Styling Strategy for variant selection
3. Surface? → background/layer-01/layer-02/layer-03, or bar-surface for narrow navigation
4. Interactive text? → tertiary + tertiary-hover
5. TMDB score? → Card: plain dot and number at 10+ votes, plain dash below. Film page: outlined dot chip at 10+ votes,
   filled neutral chip below. Dot tier follows the displayed value (success/foreground/destructive).
6. User rating, active mark or selected subtle filter? → imdb-gold (see shared mark fills)
7. Neutral badge? → badge + on-badge
8. Border? → border-strong-01 (or see Border Strategy)
9. Focus? → ring
```

---

## Related Documentation

**For component building patterns:**

- [Component Styling Strategy](./strategy-component-styling.md) - Building surfaces, buttons, forms, interactive elements
- [Layout Token Strategy](./strategy-layout-tokens.md) - Structural dimensions, z-index

**For architectural context:**

- ADR-005: Unified Theme Adapter Layer (adapter architecture)
- ADR-006: Adopt Carbon Layer Elevation Standard (layer system)
- ADR-007: Use Chakra Theme Tokens for Layout Constants (layout tokens)
- ADR-008: Adopt Carbon Light Alternating Layers (light mode pattern)
- ADR-009: Use Material Design Opacity Overlays (interaction states)
- ADR-010: Establish Core Semantic Color Token Architecture (primary/secondary/tertiary hierarchy)
- ADR-011: Standardize on "on-color" Foreground Naming (on-* prefix)
- ADR-012: Separate Button Pattern Semantics (button helper tokens)
- ADR-015: Use Border-Only Focus Indicators for Text Inputs
- ADR-016: Improve Interaction State Contrast (12% hover / 16% selected-active opacity values)

**For implementation:**

- `frontend/src/theme/color/types.ts` - UnifiedTheme interface (source of truth)
- `frontend/src/theme/color/adapters/*.ts` - Theme adapter implementations
- `frontend/src/theme/recipes/*.ts` - Recipe implementations (button, alert, badge, select, checkbox, radio, switch)
- `/theme-debug` page - Visual validation of all themes and tokens

---

**Version History:**

- v1.0 (2025-11-17): Initial split from strategy-semantic-tokens.md v2.2. Focused on color token reference, naming
  conventions, accessibility standards, and developer quick reference. Component building patterns moved to
  strategy-component-styling.md. Added Token Naming Conventions section (synthesized from ADR-011). Added
  UnifiedTheme Interface Reference section pointing to source of truth.
