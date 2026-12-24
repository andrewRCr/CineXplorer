/**
 * unified theme adapter - type definitions
 *
 * defines the UnifiedTheme interface that provides consistent cross-theme vocabulary
 * for CineXplorer's component layer. this adapter layer sits between official design
 * system tokens (GitHub Primer, IBM Carbon, GitLab Pajamas, Material Design 3),
 * CineXplorer's own Marquee palette, and application components.
 *
 * **ARCHITECTURAL DECISION (ADR-005):**
 * this interface uses CANONICAL token names only. semantic aliases like "card",
 * "surface-elevated", and "surface-highest" are documentation concepts, NOT tokens
 * that components can use. this enforces consistent vocabulary across all themes.
 *
 * **TOKEN NAMING:**
 * - all tokens use flat kebab-case structure (e.g., "layer-01", "border-strong-02")
 * - components reference tokens directly: `bg="layer-01"` (not `bg="card"`)
 * - TypeScript enforces canonical names - non-canonical names produce compile errors
 *
 * **TOKEN CATEGORIES:**
 * 1. **official mappings**: direct mappings from design system tokens
 * 2. **derived tokens**: unofficial tokens generated for cross-theme consistency
 * 3. **CineXplorer extensions**: app-specific tokens (ratings, custom semantic colors)
 *
 */

/**
 * unified theme interface providing 74 consistent tokens across all design systems
 *
 * **USAGE IN COMPONENTS:**
 * ```tsx
 * // ✅ CORRECT - Use canonical layer names
 * <Box bg="layer-01" color="foreground">Card content</Box>
 * <Box bg="layer-02" border="1px solid" borderColor="border-strong-02">Modal</Box>
 *
 * // ❌ INCORRECT - Aliases are not in the interface
 * <Box bg="card">  // TypeScript error: "card" doesn't exist
 * <Box bg="surface-elevated">  // TypeScript error
 * ```
 *
 * **SEMANTIC MEANINGS (documentation only):**
 * - `layer-01`: card surfaces, first elevation level
 * - `layer-02`: elevated surfaces, modals
 * - `layer-03`: highest elevation, dropdowns over modals
 * - `popover`: overlay surfaces (tooltips, popovers) - uses layer-02 or layer-03 depending on context
 */
export interface UnifiedTheme {
    // ===================================================================
    // CORE STRUCTURE TOKENS (base surfaces)
    // ===================================================================

    /**
     * default page background color (base canvas).
     * lowest elevation level in the visual hierarchy.
     *
     * **usage:** body backgrounds, main page containers
     */
    background: string;

    /**
     * default text color on background surfaces
     *
     * **usage:** primary text, body copy, main headings
     */
    foreground: string;

    /**
     * first elevation level (card surfaces).
     *
     * **semantic meaning:** card containers, content panels, first elevated surface.
     * this replaces the old `card` token - components should use `layer-01` directly.
     *
     * **usage:**
     * - content cards
     * - panel backgrounds
     * - first-level elevated containers
     * - the field behind Home's large watchlist still
     *
     * **text color:** use `foreground` for text on layer-01 surfaces
     *
     * **design system sources:**
     * - GitHub Primer: bgColor-muted (with shadow for differentiation)
     * - IBM Carbon: layer-01
     * - GitLab Pajamas: background.color.section (neutral-50)
     */
    "layer-01": string;

    /**
     * second elevation level (elevated surfaces, modals).
     *
     * **semantic meaning:** modals, dialogs, elevated panels.
     * this replaces the old `surface-elevated` token.
     *
     * **usage:**
     * - modal dialogs
     * - elevated panels over cards
     * - feature highlights
     *
     * **text color:** use `foreground` for text on layer-02 surfaces
     *
     * **design system sources:**
     * - GitHub Primer: bgColor-default (with shadow-lg for elevation)
     * - IBM Carbon: layer-02
     * - GitLab Pajamas: background.color.default (with shadow)
     */
    "layer-02": string;

    /**
     * third elevation level (highest elevation - dropdowns over modals).
     *
     * **semantic meaning:** dropdowns appearing over modals, highest z-index surfaces.
     *
     * **usage:**
     * - dropdown menus over modal dialogs
     * - tooltips over elevated surfaces
     * - context menus in complex UIs
     *
     * **text color:** use `foreground` for text on layer-03 surfaces
     *
     * **design system sources:**
     * - GitHub Primer: derived from bgColor-default (with shadow-lg)
     * - IBM Carbon: layer-03 (official token)
     * - GitLab Pajamas: derived from background.color.default (with shadow-lg)
     */
    "layer-03": string;

    /**
     * the bars that float over the page: the bottom bar, and the top bar in a narrow window
     *
     * **mapping:** the palette's own layer-01, partly see-through. use it through the shared style in
     * `bar-surface.ts`, which blurs what is behind it and falls back to solid layer-01.
     * **text color:** use `foreground`; `on-muted`, `tertiary` and `ring` meet the 3:1 floor for icons and rings only
     */
    "bar-surface": string;

    /**
     * overlay surfaces (tooltips, popovers, dropdowns).
     *
     * **mapping:** typically maps to layer-02 or layer-03 depending on elevation context.
     * popovers over base content use layer-02; popovers over modals use layer-03.
     *
     * **usage:** tooltips, dropdown menus, popovers, context menus
     * **text color:** use `on-popover`
     */
    popover: string;

    /**
     * field fill for inputs, selects and empty checkboxes on the page.
     *
     * **rule:** in light mode a field fills with the layer one step above the surface it sits on, as IBM Carbon's
     * field tokens do, so it differs from its surface; in dark mode it takes its surface's own color and reads as
     * see-through, while `field-popover` takes the page color. `field-01` sits on `background`, `field-02` on
     * `layer-01`, `field-03` on `layer-02`; `field-popover` on `popover`.
     */
    "field-01": string;

    /** field fill on `layer-01` surfaces (panels, dialogs, the nav bar) */
    "field-02": string;

    /** field fill on `layer-02` surfaces */
    "field-03": string;

    /** field fill on `popover` surfaces: the layer one step above whichever layer the palette's popover uses */
    "field-popover": string;

    /**
     * text color on popover backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text in tooltips, dropdown menus, popovers
     * - any content overlaid on `popover` background
     *
     * **example:**
     * ```tsx
     * <Tooltip>
     *   <Tooltip.Content bg="popover">
     *     <Text color="on-popover">Tooltip text</Text>
     *   </Tooltip.Content>
     * </Tooltip>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-popover": string;

    // ===================================================================
    // BORDER HIERARCHY (per-layer border system)
    // ===================================================================
    // inspired by IBM Carbon's per-layer border strategy, extended to all themes
    // for consistent visibility across elevation levels

    /**
     * subtle border on background or layer-01 surfaces
     *
     * **contrast:** may not meet WCAG 3:1 (design system intentional choice)
     * **usage:** aesthetic borders, non-critical dividers on base/card surfaces
     * **fallback:** use border-strong-01 for accessibility-critical contexts
     *
     * **design system sources:**
     * - GitHub Primer: borderColor-default (#d1d9e0 light, #3d444d dark)
     * - IBM Carbon: border-subtle-00 (#e0e0e0 light, #393939 dark)
     * - GitLab Pajamas: derived from neutral-100 light, neutral-700 dark
     */
    "border-subtle-00": string;

    /**
     * subtle border on layer-01 surfaces
     *
     * **purpose:** decorative borders for cards and panels on layer-01
     * **usage:** separators, dividers within cards on layer-01
     * **note:** derived as midpoint between subtle-00 and subtle-02
     */
    "border-subtle-01": string;

    /**
     * subtle border on layer-02 surfaces
     *
     * **purpose:** maintains consistent subtle aesthetic on elevated surfaces
     * **usage:** dividers within modals, panel separators on layer-02
     * **note:** Carbon provides this officially; derived for Primer/Pajamas
     */
    "border-subtle-02": string;

    /**
     * accessible border for background/layer-01 surfaces
     *
     * **contrast:** meets WCAG 3:1 minimum for non-text elements
     * **usage:**
     * - accessibility-critical borders
     * - card outlines, button borders
     * - default border choice for interactive elements
     *
     * **design system sources:**
     * - GitHub Primer: borderColor-emphasis (#818b98 light, #656c76 dark)
     * - IBM Carbon: border-strong-01 (#8d8d8d light, #6f6f6f dark)
     * - GitLab Pajamas: neutral-300 light, neutral-600 dark
     */
    "border-strong-01": string;

    /**
     * accessible border for layer-02 surfaces
     *
     * **purpose:** ensures border visibility on elevated surfaces (modals)
     * **usage:** modal borders, panel outlines on layer-02
     * **contrast:** higher contrast than border-strong-01 for layer-02 backgrounds
     */
    "border-strong-02": string;

    /**
     * accessible border for layer-03 surfaces
     *
     * **purpose:** ensures border visibility on highest elevation surfaces
     * **usage:** dropdown borders over modals, tooltip borders on layer-03
     * **contrast:** highest contrast for layer-03 backgrounds
     */
    "border-strong-03": string;

    // ===================================================================
    // SHADOW SYSTEM (elevation differentiation)
    // ===================================================================
    // provides visual depth cues across all themes. official for Primer/Pajamas,
    // optional/minimal for Carbon (which prefers layer color changes).

    /**
     * small shadow for subtle elevation (cards)
     *
     * **usage:** card containers, subtle hover states
     * **value example:** "0 1px 2px rgba(0, 0, 0, 0.12)"
     */
    "shadow-sm": string;

    /**
     * medium shadow for moderate elevation (popovers, dropdowns)
     *
     * **usage:** dropdown menus, popovers, tooltips
     * **value example:** "0 3px 6px rgba(0, 0, 0, 0.15)"
     */
    "shadow-md": string;

    /**
     * large shadow for high elevation (modals)
     *
     * **usage:** modal dialogs, overlays, drawer panels
     * **value example:** "0 8px 24px rgba(0, 0, 0, 0.2)"
     */
    "shadow-lg": string;

    // ===================================================================
    // OVERLAY TOKENS
    // ===================================================================

    /**
     * modal/dialog backdrop overlay
     *
     * **usage:** semi-transparent overlay behind modals, dialogs, drawers
     * **value:** rgba with ~70% opacity black for consistent darkening
     * **note:** same value for light and dark modes (overlay dims content equally)
     */
    backdrop: string;

    /** foreground for controls on the backdrop, including the touch menu's dots over a poster */
    "on-backdrop": string;

    // ===================================================================
    // INTERACTION STATES (per-layer interactive feedback)
    // ===================================================================
    // provides hover, selected, and active states that adapt to layer context

    /**
     * hover state background for layer-01 surfaces
     *
     * **usage:** card hover effects, interactive list items on layer-01
     * **implementation:** typically slight darkening/lightening of layer-01
     */
    "layer-hover-01": string;

    /**
     * hover state background for layer-02 surfaces
     *
     * **usage:** interactive elements within modals, hover on layer-02
     */
    "layer-hover-02": string;

    /**
     * selected state background for layer-01 surfaces
     *
     * **usage:** selected list items, active navigation items on layer-01
     * **note:** more pronounced than hover, indicates current selection
     */
    "layer-selected-01": string;

    /**
     * selected state background for layer-02 surfaces
     *
     * **usage:** selected items within modals, active tabs on layer-02
     */
    "layer-selected-02": string;

    /**
     * active/pressed state background for layer-01 surfaces
     *
     * **usage:** button press feedback, active click state on layer-01
     * **note:** most pronounced interactive state
     */
    "layer-active-01": string;

    /**
     * active/pressed state background for layer-02 surfaces
     *
     * **usage:** button press in modals, active state on layer-02
     */
    "layer-active-02": string;

    // ===================================================================
    // SEMANTIC COLORS (status, brand, interactive)
    // ===================================================================
    // per ADR-010: primary/Secondary/Tertiary hierarchy with optional brand separation.
    // per ADR-011: standardized on `on-*` prefix for ALL foreground tokens.
    // token types match usage: background tokens for fills, foreground tokens for text.
    // the old `-foreground` suffix tokens were removed; use the `on-*` prefix.

    /**
     * primary action button background color
     *
     * **token type:** BACKGROUND (for filled buttons, large color areas)
     *
     * **semantic meaning:** primary action buttons, submit buttons, key CTAs
     *
     * **usage:**
     * - submit buttons, "Save" buttons, primary CTAs
     * - always use with `on-primary` for text
     * - mandatory for all filled primary buttons
     *
     * **design system mappings (ADR-010):**
     * - GitHub Primer: GREEN (bg_success, #1f883d) - actions use green
     * - IBM Carbon: BLUE (fg_accent, #0f62fe used as bg) - unified blue
     * - GitLab Pajamas: ORANGE (#fca326) - actions use brand orange (Orange 01p)
     *
     * **distinction from `tertiary`:**
     * - primary: background token for button fills
     * - tertiary: foreground token for links/interactive text
     *
     * @see ADR-010 for full rationale on Primary/Secondary/Tertiary hierarchy
     */
    primary: string;

    /**
     * text color on primary button backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix to clearly indicate
     * "text that goes ON a primary background" (Material Design 3 pattern).
     *
     * **usage:**
     * - text on primary buttons
     * - icons on primary surfaces
     * - any content overlaid on `primary` background
     *
     * **example:**
     * ```tsx
     * <Button bg="primary" color="on-primary">Submit</Button>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-primary": string;

    /**
     * secondary action button background color
     *
     * **token type:** BACKGROUND + BORDER (outline pattern mandatory)
     *
     * **semantic meaning:** secondary actions, less prominent buttons
     *
     * **usage:**
     * - "Cancel", "Back", "Skip" buttons
     * - REQUIRED: use with `borderWidth="1px"` + `borderColor="border-strong-01"`
     * - industry standard: outline style with 1px border
     *
     * **pattern example:**
     * ```tsx
     * <Button
     *   bg="secondary"
     *   color="on-secondary"
     *   borderWidth="1px"
     *   borderColor="border-strong-01"
     * >
     *   Cancel
     * </Button>
     * ```
     *
     * @see ADR-010 for mandatory outline pattern rationale
     */
    secondary: string;

    /**
     * text color on secondary button backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text on secondary buttons
     * - icons on secondary surfaces
     * - any content overlaid on `secondary` background
     *
     * **example:**
     * ```tsx
     * <Button bg="secondary" color="on-secondary" borderWidth="1px" borderColor="border-strong-01">
     *   Cancel
     * </Button>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-secondary": string;

    /**
     * deemphasized, non-interactive background color
     *
     * **token type:** BACKGROUND (non-interactive)
     *
     * **semantic meaning:** disabled states, subtle backgrounds, deemphasized content
     *
     * **usage:**
     * - disabled buttons, inactive states
     * - subtle backgrounds for non-critical content
     * - deemphasized surfaces
     *
     * **distinction from `secondary`:**
     * - muted: non-interactive, disabled, deemphasized
     * - secondary: interactive, clickable, actionable
     *
     * @see ADR-010 for muted vs secondary distinction
     */
    muted: string;

    /**
     * text color for deemphasized, secondary text (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - help text, labels, captions
     * - timestamps, metadata
     * - secondary information that should be less prominent
     * - text on `muted` backgrounds
     *
     * **example:**
     * ```tsx
     * <Text color="on-muted" fontSize="sm">Last updated 2 hours ago</Text>
     * <Box bg="muted"><Text color="on-muted">Disabled content</Text></Box>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-muted": string;

    /**
     * interactive text, links, and accent highlights
     *
     * **token type:** FOREGROUND (for text, links, icons)
     *
     * **semantic meaning:** hyperlinks, interactive text, focus states, highlights
     *
     * **usage:**
     * - hyperlinks, clickable text
     * - focus indicators, active tab highlights
     * - interactive text elements
     *
     * **design system mappings (ADR-010):**
     * - GitHub Primer: BLUE (fg_accent, #0969da) - links use blue
     * - IBM Carbon: BLUE (fg_accent, #0f62fe) - same as primary, semantically distinct
     * - GitLab Pajamas: PURPLE (#7759c2) - links use purple (UI accent, not brand)
     *
     * **distinction from `primary`:**
     * - tertiary: foreground token for links/text
     * - primary: background token for button fills
     *
     * **replaces:** the removed `accent` name; use `tertiary`
     *
     * @see ADR-010 for Primary/Secondary/Tertiary hierarchy rationale
     */
    tertiary: string;

    /**
     * text color on tertiary backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text on tertiary-colored backgrounds, such as a menu's highlighted item
     * - rarely used otherwise, since tertiary is primarily a foreground token for links
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-tertiary": string;

    // ===================================================================
    // INTERACTION STATE TOKENS (color-based)
    // ===================================================================
    // per ADR-009: Material Design opacity overlays (8% hover, 12% active)
    // these tokens provide pre-calculated interaction states for semantic colors

    /**
     * hover state for primary action buttons (ADR-009)
     *
     * **implementation:** primary color + 8% foreground opacity overlay
     * **usage:** solid button hover effects
     *
     * **example:**
     * ```tsx
     * <Button bg="primary" color="on-primary" _hover={{ bg: "primary-hover" }}>
     *   Save
     * </Button>
     * ```
     *
     * @see ADR-009 for Material Design opacity overlay rationale
     */
    "primary-hover": string;

    /**
     * active/pressed state for primary action buttons (ADR-009)
     *
     * **implementation:** primary color + 12% foreground opacity overlay
     * **usage:** solid button active/pressed effects
     *
     * **example:**
     * ```tsx
     * <Button bg="primary" _active={{ bg: "primary-active" }}>Save</Button>
     * ```
     *
     * @see ADR-009 for Material Design opacity overlay rationale
     */
    "primary-active": string;

    /**
     * hover state for secondary/subtle buttons (ADR-009)
     *
     * **implementation:** secondary color + 8% foreground opacity overlay
     * **usage:** subtle button hover effects (via button-subtle token)
     *
     * **example:**
     * ```tsx
     * <Button bg="button-subtle" _hover={{ bg: "secondary-hover" }}>Options</Button>
     * ```
     *
     * @see ADR-009 for Material Design opacity overlay rationale
     * @see ADR-012 for button-subtle usage pattern
     */
    "secondary-hover": string;

    /**
     * active/pressed state for secondary/subtle buttons (ADR-009)
     *
     * **implementation:** secondary color + 12% foreground opacity overlay
     * **usage:** subtle button active/pressed effects
     *
     * **example:**
     * ```tsx
     * <Button bg="button-subtle" _active={{ bg: "secondary-active" }}>Options</Button>
     * ```
     *
     * @see ADR-009 for Material Design opacity overlay rationale
     */
    "secondary-active": string;

    /**
     * hover state for tertiary/interactive text (ADR-009)
     *
     * **implementation:** tertiary color brightened/saturated
     * **usage:** link hover states, interactive text
     *
     * **example:**
     * ```tsx
     * <Link color="tertiary" _hover={{ color: "tertiary-hover" }}>Learn more</Link>
     * ```
     *
     * @see ADR-009 for interaction state approach
     */
    "tertiary-hover": string;

    /**
     * active/pressed state for tertiary/interactive text (ADR-009)
     *
     * **implementation:** tertiary color darkened/desaturated
     * **usage:** link active/pressed states
     *
     * **example:**
     * ```tsx
     * <Link color="tertiary" _active={{ color: "tertiary-active" }}>Learn more</Link>
     * ```
     *
     * @see ADR-009 for interaction state approach
     */
    "tertiary-active": string;

    /**
     * logo and brand identity color (optional - not all themes have brand colors)
     *
     * **token type:** EITHER (context-dependent - can be background or foreground)
     *
     * **semantic meaning:** brand identity, logo color, special brand moments
     *
     * **usage:**
     * - logo sections, brand identity elements
     * - special brand moments (hero sections, marketing pages)
     * - company-specific UI elements
     *
     * **NOT for general component use** - use `primary`/`secondary`/`tertiary` for UI actions
     *
     * **design system mappings (ADR-010):**
     * - GitHub Primer: `undefined` (no brand color - black/white logo)
     * - IBM Carbon: BLUE (#0f62fe) - IBM brand blue
     * - GitLab Pajamas: ORANGE (#fca326) - GitLab brand orange (Orange 01p from tanuki logo)
     *
     * **example - GitLab:**
     * - logo: uses `brand` (orange 01p) + `brandSecondary` (orange 02p) + `brandTertiary` (orange 03p/tanuki red)
     * - primary button: uses `primary` (orange 01p, same as brand)
     * - links: use `tertiary` (purple, UI accent not brand)
     *
     * @see ADR-010 for brand vs primary distinction and usage guidelines
     */
    brand?: string;

    /**
     * secondary brand color (optional - for systems with multiple brand colors)
     *
     * **token type:** EITHER (context-dependent)
     *
     * **semantic meaning:** secondary brand accents, additional brand colors
     *
     * **usage:**
     * - additional brand accents (e.g., GitLab orange)
     * - secondary brand moments
     * - complementary brand elements
     *
     * **NOT for general component use** - use functional tokens for UI
     *
     * **design system mappings (ADR-010):**
     * - GitHub Primer: `undefined`
     * - IBM Carbon: `undefined`
     * - GitLab Pajamas: ORANGE (#fc6d26) - medium orange (Orange 02p, middle of tanuki logo gradient)
     *
     * @see ADR-010 for optional brand token usage guidelines
     */
    brandSecondary?: string;

    /**
     * text color on brand backgrounds (ADR-011 canonical naming, optional).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text on brand-colored backgrounds
     * - logo text overlays
     * - brand moment text content
     *
     * **design system mappings (ADR-011):**
     * - GitHub Primer: `undefined` (no brand token)
     * - IBM Carbon: maps to `on-primary` (brand IS primary blue)
     * - GitLab Pajamas: maps to `on-primary` (white text on brand orange)
     * - Material Design 3: maps to `on-primary` (brand IS primary purple)
     *
     * **example:**
     * ```tsx
     * <Box bg="brand" color="on-brand">Brand Section</Box>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-brand"?: string;

    /**
     * text color on secondary brand backgrounds (ADR-011 canonical naming, optional).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text on brandSecondary-colored backgrounds
     * - secondary brand moment text content
     *
     * **design system mappings (ADR-011):**
     * - GitHub Primer: `undefined` (no brandSecondary token)
     * - IBM Carbon: `undefined` (no brandSecondary token)
     * - GitLab Pajamas: maps to `on-primary` (works well on orange)
     * - Material Design 3: `undefined` (no brandSecondary token)
     *
     * **example:**
     * ```tsx
     * <Box bg="brandSecondary" color="on-brandSecondary">Secondary Brand</Box>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-brandSecondary"?: string;

    /**
     * tertiary brand color (optional - for systems with three distinct brand colors).
     *
     * **purpose:** tertiary brand identity color (rare - only for multi-color brand identities)
     *
     * **usage:**
     * - logo elements with 3+ colors
     * - tertiary brand accents
     * - brand gradient endpoints
     *
     * **NOT for general component use** - use semantic tokens (primary/secondary/tertiary) instead.
     *
     * **design system mappings:**
     * - GitHub Primer: `undefined`
     * - IBM Carbon: `undefined`
     * - GitLab Pajamas: ORANGE (#e24329) - tanuki red (Orange 03p, darkest in logo gradient)
     * - Material Design 3: `undefined`
     *
     * **example - GitLab logo gradient:**
     * GitLab's tanuki logo uses 3 oranges: bright (#fca326) → medium (#fc6d26) → red (#e24329)
     *
     * @see ADR-010 for optional brand token usage guidelines
     */
    brandTertiary?: string;

    /**
     * text color on tertiary brand backgrounds (ADR-011 canonical naming, optional).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text on brandTertiary-colored backgrounds
     * - tertiary brand moment text content
     *
     * **design system mappings (ADR-011):**
     * - GitHub Primer: `undefined` (no brandTertiary token)
     * - IBM Carbon: `undefined` (no brandTertiary token)
     * - GitLab Pajamas: maps to `on-primary` (white text on tanuki red)
     * - Material Design 3: `undefined` (no brandTertiary token)
     *
     * **example:**
     * ```tsx
     * <Box bg="brandTertiary" color="on-brandTertiary">Tertiary Brand</Box>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-brandTertiary"?: string;

    // ===================================================================
    // BUTTON PATTERN TOKENS (ADR-012)
    // ===================================================================
    // separate button pattern semantics from color semantics.
    // these tokens map consistently across all themes to avoid confusion.

    /**
     * border/text color for neutral outline buttons - DEFAULT (ADR-012).
     *
     * **pattern:** transparent background with neutral gray border
     * **mapping:** always maps to `border-strong-01` (neutral) across all themes
     *
     * **usage:**
     * - utility actions: OAuth buttons, navigation (Back/Cancel), filter toggles
     * - most common outline button type
     * - use with Chakra's `variant="outline"`
     *
     * **hover behavior:** shifts to tertiary/accent to signal interactivity
     *
     * **example:**
     * ```tsx
     * <Button
     *   variant="outline"
     *   borderColor="button-outline"
     *   color="on-button-outline"
     *   _hover={{ bg: "tertiary/8", borderColor: "tertiary" }}
     * >
     *   Cancel
     * </Button>
     * ```
     *
     * **rationale:** most outline buttons are neutral utility actions, not branded.
     * default name (`button-outline`) is the most common use case.
     *
     * @see ADR-012 for button pattern semantics and neutral vs primary distinction
     */
    "button-outline": string;

    /**
     * text color on neutral outline button backgrounds (ADR-012)
     *
     * **mapping:** always maps to `foreground` across all themes
     *
     * @see ADR-012 for button pattern semantics rationale
     */
    "on-button-outline": string;

    /**
     * border/text color for primary outline buttons - EXPLICIT (ADR-012).
     *
     * **pattern:** transparent background with primary brand color border
     * **mapping:** always maps to `primary` across all themes
     *
     * **usage:**
     * - branded actions in outline style (less common than neutral)
     * - high emphasis but less visual weight than solid primary
     * - use with Chakra's `variant="outline"`
     *
     * **hover behavior:** stays in primary color family (bg overlay)
     *
     * **example:**
     * ```tsx
     * <Button
     *   variant="outline"
     *   borderColor="button-outline-primary"
     *   color="on-button-outline-primary"
     *   _hover={{ bg: "primary/8" }}
     * >
     *   Learn More
     * </Button>
     * ```
     *
     * **rationale:** explicit name signals special case - when you want brand color
     * in outline style (GitHub green, Carbon blue, GitLab orange, Material purple).
     *
     * @see ADR-012 for button pattern semantics and neutral vs primary distinction
     */
    "button-outline-primary": string;

    /**
     * text color on primary outline button backgrounds (ADR-012)
     *
     * **mapping:** always maps to `on-primary` across all themes
     *
     * @see ADR-012 for button pattern semantics rationale
     */
    "on-button-outline-primary": string;

    /**
     * background color for subtle filled buttons (ADR-012).
     *
     * **pattern:** filled background with muted color
     * **mapping:** always maps to `secondary` color across all themes
     *
     * **usage:**
     * - medium-emphasis actions (between primary and ghost)
     * - use with Chakra's `variant="subtle"`
     *
     * **example:**
     * ```tsx
     * <Button variant="subtle" bg="button-subtle" color="on-button-subtle">
     *   Options
     * </Button>
     * ```
     *
     * **rationale:** subtle buttons use the secondary (gray-ish) color for
     * medium emphasis without competing with primary action buttons.
     *
     * @see ADR-012 for button pattern semantics rationale
     */
    "button-subtle": string;

    /**
     * text color on subtle button backgrounds (ADR-012)
     *
     * **mapping:** always maps to `on-secondary` across all themes
     *
     * @see ADR-012 for button pattern semantics rationale
     */
    "on-button-subtle": string;

    /**
     * background color for selected state of subtle buttons (ADR-012 extension).
     *
     * **pattern:** selected state for subtle filled buttons
     * **mapping:** always maps to `layer-selected-02` across all themes
     *
     * **usage:**
     * - selected subtle buttons (e.g., theme selector, filter toggles)
     * - use when subtle button represents a selectable option
     * - transitions from "filled button" to "selected surface" semantics
     *
     * **rationale:** when a subtle button is selected, it shifts from button
     * semantics (secondary color) to surface semantics (layer-selected-*).
     * this requires different foreground color for proper contrast across themes.
     *
     * **example:**
     * ```tsx
     * <Button
     *   bg={isSelected ? "button-subtle-selected" : "button-subtle"}
     *   color={isSelected ? "on-button-subtle-selected" : "on-button-subtle"}
     * >
     *   Theme Option
     * </Button>
     * ```
     *
     * @see ADR-012 for button pattern semantics rationale
     */
    "button-subtle-selected": string;

    /**
     * text color on selected subtle button backgrounds (ADR-012 extension).
     *
     * **mapping:** always maps to `foreground` across all themes
     *
     * **rationale:** selected subtle buttons use layer-selected-02 which pairs
     * with foreground (not on-secondary), ensuring proper contrast in all themes.
     *
     * @see ADR-012 for button pattern semantics rationale
     */
    "on-button-subtle-selected": string;

    // ===================================================================
    // STATUS COLORS (semantic feedback)
    // ===================================================================
    // per ADR-011: all foreground tokens use `on-*` prefix for consistency.
    // the `-foreground` suffix variants were removed; use `on-*` roles.

    /**
     * danger, error, and delete action background color
     *
     * **usage:** delete buttons, error alerts, destructive actions
     */
    destructive: string;

    /**
     * text color on destructive backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix.
     *
     * **usage:**
     * - text on destructive buttons
     * - text in error alerts
     * - any content overlaid on `destructive` background
     *
     * **example:**
     * ```tsx
     * <Button bg="destructive" color="on-destructive">Delete</Button>
     * <Alert bg="destructive/10"><Text color="on-destructive">Error occurred</Text></Alert>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-destructive": string;

    /**
     * success, confirmation, and positive feedback background color
     *
     * **usage:** success alerts, confirmation messages, high ratings
     */
    success: string;

    /**
     * text color on success backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix.
     *
     * **usage:**
     * - text in success alerts
     * - text on success badges
     * - any content overlaid on `success` background
     *
     * **example:**
     * ```tsx
     * <Alert bg="success/10"><Text color="on-success">Action completed</Text></Alert>
     * <Badge bg="success" color="on-success">Active</Badge>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-success": string;

    /**
     * warning, caution, and validation warning background color
     *
     * **usage:** warning alerts, validation messages, caution states
     */
    warning: string;

    /**
     * text color on warning backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix.
     *
     * **usage:**
     * - text in warning alerts
     * - text on warning badges
     * - any content overlaid on `warning` background
     *
     * **example:**
     * ```tsx
     * <Alert bg="warning/10"><Text color="on-warning">Please verify</Text></Alert>
     * <Badge bg="warning" color="on-warning">Pending</Badge>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-warning": string;

    /**
     * informational message background color
     *
     * **usage:** info alerts, help text, neutral information
     */
    info: string;

    /**
     * text color on info backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix.
     *
     * **usage:**
     * - text in info alerts
     * - text on info badges
     * - any content overlaid on `info` background
     *
     * **example:**
     * ```tsx
     * <Alert bg="info/10"><Text color="on-info">Helpful tip</Text></Alert>
     * <Badge bg="info" color="on-info">New</Badge>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-info": string;

    // ===================================================================
    // CINEXPLORER EXTENSIONS (app-specific semantic tokens)
    // ===================================================================
    // movie app-specific tokens centralized from palette files

    /**
     * gold for rating stars and the visitor's mark on film cards.
     *
     * **standard:** each theme sets its own accessible gold in both modes.
     * **usage:** `RatingStars` shows earned half stars for a user rating, and card marks use the same gold.
     *
     * ```tsx
     * <RatingStars rating={7} />
     * ```
     */
    "imdb-gold": string;

    /**
     * badge background (genre tags, neutral labels)
     *
     * **usage:** genre tags, content ratings, neutral labels and film page scores below ten votes
     * **text color:** use `on-badge`
     */
    badge: string;

    /**
     * text color on badge backgrounds (ADR-011 canonical naming).
     *
     * **naming convention:** uses industry-standard `on-*` prefix for consistency.
     *
     * **usage:**
     * - text in genre tags, content rating badges
     * - any content overlaid on `badge` background
     *
     * **example:**
     * ```tsx
     * <Badge bg="badge" color="on-badge">Action</Badge>
     * <Badge bg="badge" color="on-badge">PG-13</Badge>
     * ```
     *
     * @see ADR-011 for on-* naming convention rationale
     */
    "on-badge": string;

    /**
     * active drag state background (item being dragged)
     *
     * **usage:** watchlist reordering, drag-and-drop interactions
     */
    "drag-active": string;

    /**
     * valid drop zone indicator
     *
     * **usage:** drop target highlighting during drag operations
     */
    "drop-zone": string;

    /**
     * the red stripe of the beam in the site's name and mark
     *
     * **standard:** the three stripes are the same in every theme, with one set for each mode.
     * **usage:** `CineXplorerName` and `CineXplorerMark` only. on the bars' see-through surface the stripes may fall
     * below 3:1, so nothing a visitor has to make out takes these colors.
     *
     * @see ADR-076 for why they ignore the palette
     */
    "beam-red": string;

    /** the green stripe of the beam */
    "beam-green": string;

    /** the blue stripe of the beam */
    "beam-blue": string;

    // ===================================================================
    // UI ELEMENT TOKENS (borders, inputs, focus)
    // ===================================================================

    /**
     * focus ring color (keyboard navigation indicator)
     *
     * **accessibility:** must meet WCAG contrast requirements
     * **usage:** focus indicators, keyboard navigation
     */
    ring: string;
}
