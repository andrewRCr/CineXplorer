import { Input, type InputProps } from "@chakra-ui/react";

/**
 * styled input component
 *
 * wrapper around Chakra Input with ADR-015 border-only focus pattern.
 * provides layer-aware border hierarchy and hover/focus transitions.
 *
 * **use for:** standard text input fields following the border-only focus pattern
 * (no outline ring - border color change is sufficient per ADR-015).
 *
 * **pattern:**
 * - default: `border-strong-{layer}` border
 * - hover (not focused): `border-strong-{layer+1}` + `tertiary/8` background tint
 * - focus: `tertiary` border (border change is sufficient focus indicator)
 *
 * **do NOT use for:**
 * - highly custom inputs that need different styling (use Chakra Input directly)
 * - inputs that need outline rings (use Chakra Input with `_focusVisible`)
 *
 * @example
 * ```tsx
 * // On layer-01 (default)
 * <StyledInput placeholder="Enter text" />
 *
 * // On layer-02 (cards, elevated surfaces)
 * <StyledInput layer="02" placeholder="Search..." />
 *
 * // With additional Chakra props
 * <StyledInput placeholder="Email" type="email" maxW="300px" />
 * ```
 *
 * pattern: similar to TextLink.tsx (encapsulated wrapper for special cases).
 * styling logic lives inside component - no separate utility file needed.
 */

interface StyledInputProps extends InputProps {
  /**
   * layer context for appropriate border hierarchy
   * - "01": default layer (transparent background)
   * - "02": elevated surfaces (background fill)
   */
  layer?: "01" | "02";
}

export const StyledInput = ({ layer = "01", ...props }: StyledInputProps) => {
  const layerNum = parseInt(layer);

  return (
    <Input
      bg={layerNum === 1 ? "transparent" : "background"}
      color="foreground"
      css={{
        borderColor: `var(--chakra-colors-border-strong-0${layerNum})`,
        "&:hover:not(:focus)": {
          borderColor: `var(--chakra-colors-border-strong-0${layerNum + 1})`,
          backgroundColor:
            "color-mix(in srgb, var(--chakra-colors-tertiary) 8%, transparent)",
        },
        "&:focus": {
          borderColor: "var(--chakra-colors-tertiary)",
          backgroundColor:
            layerNum === 1 ? "transparent" : "var(--chakra-colors-background)",
          outline: "none",
        },
      }}
      {...props}
    />
  );
};
