import { Input, type InputProps } from "@chakra-ui/react";

/**
 * styled input component
 *
 * wrapper around Chakra Input with ADR-015 border-only focus pattern, for fields on `layer-01` surfaces
 * (panels, dialogs, the nav bar).
 *
 * **use for:** standard text input fields following the border-only focus pattern
 * (no outline ring - border color change is sufficient per ADR-015).
 *
 * **pattern:**
 * - default: filled with `field-02` (in light mode the layer above its surface), with a `border-strong-01` border
 * - hover (not focused or disabled): `border-strong-02` + the `tertiary/8` tint over the surface in place of the fill
 * - focus: `tertiary` border (border change is sufficient focus indicator), keeping the fill
 *
 * **do NOT use for:**
 * - highly custom inputs that need different styling (use Chakra Input directly)
 * - inputs that need outline rings (use Chakra Input with `_focusVisible`)
 *
 * @example
 * ```tsx
 * <StyledInput placeholder="Enter text" />
 *
 * // With additional Chakra props
 * <StyledInput placeholder="Email" type="email" maxW="300px" />
 * ```
 *
 * pattern: similar to TextLink.tsx (encapsulated wrapper for special cases).
 * styling logic lives inside component - no separate utility file needed.
 */
export const StyledInput = (props: InputProps) => (
  <Input
    bg="field-02"
    color="foreground"
    css={{
      borderColor: "var(--chakra-colors-border-strong-01)",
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
