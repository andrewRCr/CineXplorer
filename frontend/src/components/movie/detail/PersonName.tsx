import { Box, type JsxStyleProps } from "@chakra-ui/react";
import type { ReactNode } from "react";
import type { Person } from "./filmCredits";

interface PersonNameProps extends JsxStyleProps {
  person: Person;
  children?: ReactNode;
}

export function PersonName({
  person,
  children,
  ...styleProps
}: PersonNameProps) {
  return (
    <Box as="span" {...styleProps}>
      {children ?? person.name}
    </Box>
  );
}
