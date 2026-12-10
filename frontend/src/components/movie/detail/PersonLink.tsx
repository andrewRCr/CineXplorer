import type { ComponentProps, ReactNode } from "react";
import type { Person } from "./filmCredits";
import { TmdbLink } from "./TmdbLink";

type PersonLinkProps = Omit<
  ComponentProps<typeof TmdbLink>,
  "path" | "children"
> & {
  person: Person;
  children?: ReactNode;
};

export function PersonLink({
  person,
  children,
  ...styleProps
}: PersonLinkProps) {
  return (
    <TmdbLink {...styleProps} path={`/person/${person.id}`}>
      {children ?? person.name}
    </TmdbLink>
  );
}
