import { Textarea, type TextareaProps } from "@chakra-ui/react";

/**
 * styled textarea component
 *
 * wrapper around Chakra Textarea with ADR-015 border-only focus pattern.
 * provides layer-aware border hierarchy and hover/focus transitions.
 *
 * **use for:** multiline text input fields following the border-only focus pattern
 * (no outline ring - border color change is sufficient per ADR-015).
 *
 * **pattern:**
 * - default: `border-strong-{layer}` border
 * - hover (not focused): `border-strong-{layer+1}` + `tertiary/8` background tint
 * - focus: `tertiary` border (border change is sufficient focus indicator)
 *
 * **do NOT use for:**
 * - highly custom textareas that need different styling (use Chakra Textarea directly)
 * - textareas that need outline rings (use Chakra Textarea with `_focusVisible`)
 *
 * @example
 * ```tsx
 * // On layer-01 (default)
 * <StyledTextarea placeholder="Enter description" rows={4} />
 *
 * // On layer-02 (cards, elevated surfaces)
 * <StyledTextarea layer="02" placeholder="Comments..." rows={3} />
 *
 * // With additional Chakra props
 * <StyledTextarea placeholder="Bio" rows={5} maxW="600px" />
 * ```
 *
 * pattern: similar to TextLink.tsx (encapsulated wrapper for special cases).
 * styling logic lives inside component - no separate utility file needed.
 */

interface StyledTextareaProps extends TextareaProps {
  /**
   * layer context for appropriate border hierarchy
   * - "01": default layer (transparent background)
   * - "02": elevated surfaces (background fill)
   */
  layer?: "01" | "02";
}

export const StyledTextarea = ({
  layer = "01",
  ...props
}: StyledTextareaProps) => {
  const borderHover = layer === "01" ? "border-strong-02" : "border-strong-03";

  return (
    <Textarea
      borderColor={`border-strong-${layer}`}
      bg={layer === "01" ? "transparent" : "background"}
      color="foreground"
      css={{
        "&:hover:not(:focus)": {
          borderColor: `var(--chakra-colors-${borderHover})`,
          backgroundColor:
            "color-mix(in srgb, var(--chakra-colors-tertiary) 8%, transparent)",
        },
        "&:focus": {
          borderColor: "var(--chakra-colors-tertiary)",
          backgroundColor:
            layer === "01" ? "transparent" : "var(--chakra-colors-background)",
          outline: "none",
        },
      }}
      {...props}
    />
  );
};
