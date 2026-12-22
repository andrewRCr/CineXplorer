import type { JsxStyleProps } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { TextLink } from "@/components/common";
import { detailLinkQuery } from "@/lib/detailLinkQuery";
import type { Person } from "./filmCredits";

interface PersonNameProps extends Pick<
  JsxStyleProps,
  "display" | "fontWeight"
> {
  person: Person;
  children?: ReactNode;
}

export function PersonName({
  person,
  children,
  ...styleProps
}: PersonNameProps) {
  const [searchParams] = useSearchParams();
  return (
    <TextLink
      to={`/person/${person.id}${detailLinkQuery(searchParams)}`}
      color="inherit"
      display="inline"
      _hover={{ color: "inherit" }}
      {...styleProps}
    >
      {children ?? person.name}
    </TextLink>
  );
}
