import { Textarea, type TextareaProps } from "@chakra-ui/react";

/**
 * styled textarea component
 *
 * wrapper around Chakra Textarea with ADR-015 border-only focus pattern, for fields on `layer-01` surfaces
 * (panels, dialogs, the nav bar).
 *
 * **use for:** multiline text input fields following the border-only focus pattern
 * (no outline ring - border color change is sufficient per ADR-015).
 *
 * **pattern:**
 * - default: filled with `field-02` (in light mode the layer above its surface), with a `border-strong-01` border
 * - hover (not focused or disabled): `border-strong-02` + the `tertiary/8` tint over the surface in place of the fill
 * - focus: `tertiary` border (border change is sufficient focus indicator), keeping the fill
 *
 * **do NOT use for:**
 * - highly custom textareas that need different styling (use Chakra Textarea directly)
 * - textareas that need outline rings (use Chakra Textarea with `_focusVisible`)
 *
 * @example
 * ```tsx
 * <StyledTextarea placeholder="Enter description" rows={4} />
 *
 * // With additional Chakra props
 * <StyledTextarea placeholder="Bio" rows={5} maxW="600px" />
 * ```
 *
 * pattern: similar to TextLink.tsx (encapsulated wrapper for special cases).
 * styling logic lives inside component - no separate utility file needed.
 */
export const StyledTextarea = (props: TextareaProps) => (
  <Textarea
    borderColor="border-strong-01"
    bg="field-02"
    color="foreground"
    css={{
      "&:hover:not(:focus):not(:disabled)": {
        borderColor: "var(--chakra-colors-border-strong-02)",
        backgroundColor:
          "color-mix(in srgb, var(--chakra-colors-tertiary) 8%, transparent)",
      },
      "&:focus": {
        borderColor: "var(--chakra-colors-tertiary)",
        backgroundColor: "var(--chakra-colors-field-02)",
        outline: "none",
      },
    }}
    {...props}
  />
);
