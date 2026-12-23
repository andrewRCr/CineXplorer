import { HStack, Image, Link as ChakraLink, Text } from "@chakra-ui/react";
import { Link } from "react-router";
import logo from "@/assets/icons8-movie-64.webp";

export default function Wordmark() {
  return (
    <ChakraLink
      asChild
      color="foreground"
      textDecoration="none"
      // it gives way before the controls beside it do, down to its image
      flex={{ base: "0 9999 auto", lg: "0 0 auto" }}
      minW={{ base: "7", lg: "auto" }}
      _focusVisible={{
        outlineWidth: "2px",
        outlineStyle: "solid",
        outlineColor: "ring",
        outlineOffset: "2px",
      }}
    >
      <Link to="/">
        {/* where the row has no room for the text, it wraps out of this one line's sight and stays the link's name */}
        <HStack
          gap={{ base: 1, lg: 3 }}
          lgDown={{ h: "7", flexWrap: "wrap", overflow: "hidden" }}
        >
          <Image src={logo} alt="" boxSize={{ base: "7", lg: "12" }} />
          <Text fontSize={{ base: "lg", lg: "2xl" }} fontWeight="bold">
            CineXplorer
          </Text>
        </HStack>
      </Link>
    </ChakraLink>
  );
}
