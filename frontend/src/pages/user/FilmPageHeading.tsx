import type { Ref } from "react";
import { Heading, useBreakpointValue } from "@chakra-ui/react";

export function FilmPageHeading({
  children,
  ref,
}: {
  children: string;
  ref?: Ref<HTMLHeadingElement>;
}) {
  const inWideNav = useBreakpointValue(
    { base: false, lg: true },
    { ssr: false },
  );
  return (
    <Heading
      as="h1"
      size="xl"
      srOnly={inWideNav || undefined}
      mb={inWideNav ? undefined : 4}
      tabIndex={-1}
      ref={ref}
    >
      {children}
    </Heading>
  );
}
