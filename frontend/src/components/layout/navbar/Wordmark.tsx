import { Link as ChakraLink } from "@chakra-ui/react";
import { Link } from "react-router";
import { CineXplorerMark, CineXplorerName } from "@/assets/CineXplorerLogo";
import { wideBarPress } from "./barControl";

// a hair under the name's 7.75rem on a narrow bar, so a width the browser rounds down still shows it
const nameFits = "@container wordmark (min-width: 7.7rem)";

export default function Wordmark() {
  return (
    <ChakraLink
      asChild
      aria-label="CineXplorer"
      color="foreground"
      textDecoration="none"
      css={wideBarPress}
      // sized here, since a size container takes no width from what it holds
      containerType="inline-size"
      containerName="wordmark"
      w={{ base: "7.75rem", lg: "10.125rem" }}
      h={{ base: "7", lg: "auto" }}
      minH="24px"
      // it gives way before the controls beside it do, down to the mark
      flex={{ base: "0 9999 auto", lg: "0 0 auto" }}
      minW="7"
      _focusVisible={{
        outlineWidth: "2px",
        outlineStyle: "solid",
        outlineColor: "ring",
        outlineOffset: "2px",
      }}
    >
      <Link to="/">
        <CineXplorerName
          w="100%"
          display="none"
          css={{ [nameFits]: { display: "block" } }}
        />
        <CineXplorerMark w="7" css={{ [nameFits]: { display: "none" } }} />
      </Link>
    </ChakraLink>
  );
}
