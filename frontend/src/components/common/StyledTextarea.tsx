import { Textarea, type TextareaProps } from "@chakra-ui/react";
import { fieldBorder, fieldHover } from "@/theme/field-fill";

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
 * - default: filled with `field-02`, the layer above its surface, with that fill's border
 * - hover (not focused): a stronger border and a `tertiary` tint over the fill
 * - focus: `tertiary` border (border change is sufficient focus indicator)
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
    borderColor={fieldBorder["field-02"].rest}
    bg="field-02"
    color="foreground"
    css={{
      "&:hover:not(:focus)": {
        borderColor: `var(--chakra-colors-${fieldBorder["field-02"].hover})`,
        backgroundColor: fieldHover("field-02"),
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
