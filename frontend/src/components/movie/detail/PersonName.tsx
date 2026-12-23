import type { JsxStyleProps } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { TextLink } from "@/components/common";
import { useBackStepLink } from "@/components/navigation/useBackStepLink";
import { detailLinkQuery } from "@/lib/detailLinkQuery";
import type { Person } from "./filmCredits";

interface PersonNameProps extends Pick<
  JsxStyleProps,
  | "borderRadius"
  | "css"
  | "display"
  | "fontWeight"
  | "h"
  | "scrollMarginInline"
  | "textDecoration"
  | "_focus"
  | "_focusVisible"
  | "_hover"
> {
  person: Person;
  "aria-describedby"?: string;
  children?: ReactNode;
}

export function PersonName({
  person,
  children,
  ...styleProps
}: PersonNameProps) {
  const [searchParams] = useSearchParams();
  const to = `/person/${person.id}${detailLinkQuery(searchParams)}`;
  const stepLink = useBackStepLink(to, person.id);
  return (
    <TextLink
      to={to}
      {...stepLink}
      color="inherit"
      display="inline"
      _hover={{ color: "inherit" }}
      {...styleProps}
    >
      {children ?? person.name}
    </TextLink>
  );
}
