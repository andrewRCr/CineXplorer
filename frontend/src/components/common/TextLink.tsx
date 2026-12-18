import { Link as ChakraLink } from "@chakra-ui/react";
import {
  Link as RouterLink,
  type LinkProps as RouterLinkProps,
} from "react-router";
import type { ReactNode } from "react";

/**
 * text link component
 *
 * styled text link for inline navigation. integrates React Router with Chakra UI
 * semantic tokens to provide consistent hyperlink appearance (underline, color, focus).
 *
 * **use for:** inline text links that should look like traditional hyperlinks
 * (navbar menus, footer links, content body links).
 *
 * **do NOT use for:**
 * - wrapping buttons (use Link directly: `<Link to={path} style={{ textDecoration: "none" }}>`)
 * - block navigation (cards, posters - use Link with `display: "block"`)
 * - inheriting parent styles (use Link with `color: "inherit"`)
 * - logo/brand elements (use Link with no decoration)
 *
 * @example
 * ```tsx
 * // Navbar menu item
 * <TextLink to="/browse">Explore</TextLink>
 *
 * // Footer link
 * <TextLink to="/privacy">Privacy Policy</TextLink>
 *
 * // Inline content link
 * <Text>See our <TextLink to="/terms">terms of service</TextLink> for details.</Text>
 *
 * // With custom color override
 * <TextLink to="/watchlist" color="primary">Watchlist</TextLink>
 *
 * // With additional Chakra props
 * <TextLink to="/library" fontSize="lg" fontWeight="bold">Library</TextLink>
 * ```
 *
 * pattern: uses Chakra Link's `asChild` composition to wrap React Router Link,
 * applying semantic tokens (tertiary color, hover states, underline, focus ring)
 * while maintaining React Router navigation functionality.
 */

// React Router's `mask` (a masked URL) would collide with Chakra's CSS `mask` style prop
interface TextLinkProps extends Omit<RouterLinkProps, "color" | "mask"> {
  children: ReactNode;
  // allow Chakra color prop to override default
  color?: string;
  // allow other Chakra Link style props
  [key: string]: unknown;
}

export const TextLink = ({
  to,
  children,
  color = "tertiary",
  ...props
}: TextLinkProps) => {
  return (
    <ChakraLink
      asChild
      color={color}
      textDecoration="underline"
      textUnderlineOffset="2px"
      textDecorationThickness="1px" // browser default, explicit for consistency
      _hover={{ color: "tertiary-hover" }}
      _focus={{
        outline: "2px solid",
        outlineColor: "ring",
        outlineOffset: "2px",
      }}
      {...props}
    >
      <RouterLink to={to}>{children}</RouterLink>
    </ChakraLink>
  );
};
