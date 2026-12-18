import type { ReactNode } from "react";
import { Icon, Link, VisuallyHidden, type LinkProps } from "@chakra-ui/react";
import { LuExternalLink } from "react-icons/lu";

interface TmdbLinkProps extends Omit<LinkProps, "href" | "target" | "rel"> {
  path: string;
  children: ReactNode;
}

export function TmdbLink({ path, children, ...styleProps }: TmdbLinkProps) {
  return (
    <Link
      variant="underline"
      color="tertiary"
      _hover={{ color: "tertiary-hover" }}
      {...styleProps}
      href={`https://www.themoviedb.org${path}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>
        {children}
        <Icon
          as={LuExternalLink}
          display="inline"
          boxSize="3.5"
          ms="1.5"
          aria-hidden="true"
        />
        {/* keep the hidden suffix inline so its comma joins the link text */}
        <VisuallyHidden
          display="inline"
          position="static"
          fontSize="0"
          lineHeight="0"
          letterSpacing="normal"
          m="0"
        >
          , opens TMDB in a new tab
        </VisuallyHidden>
      </span>
    </Link>
  );
}
