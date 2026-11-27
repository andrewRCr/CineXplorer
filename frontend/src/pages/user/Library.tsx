import { useRef } from "react";
import { Box, Heading } from "@chakra-ui/react";
import LibraryFilms from "./LibraryFilms";

export default function Library() {
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <Box py={4}>
      <Heading as="h1" mb={4} tabIndex={-1} ref={heading}>
        Library
      </Heading>
      <LibraryFilms returnFocus={() => heading.current} />
    </Box>
  );
}
