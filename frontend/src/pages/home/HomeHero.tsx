import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, Link as RouterLink } from "react-router";
import { Box, Button, Flex, Heading, Link, Text } from "@chakra-ui/react";
import { announce } from "@/lib/announcer";
import { featuredFilmIdFrom, featuredFilmQuery } from "@/lib/queries";
import { FilmHero } from "@/components/movie/FilmHero";
import { pressArea } from "@/theme/touch-target";
import { homeFilmPath } from "@/utilities/filmLinks";
import { signInPathFor } from "@/utilities/returnPath";

/** the signed-out pitch, with an optional notice under its actions that screen readers are told too */
export function HomeHero({ notice }: { notice?: string }) {
  const [params] = useSearchParams();
  useEffect(() => {
    if (notice) announce(notice);
  }, [notice]);
  const { data: film } = useQuery(
    featuredFilmQuery(featuredFilmIdFrom(params)),
  );
  return (
    <FilmHero
      film={film}
      focusPoint={film?.focus_point}
      mirrored={film?.mirrored}
      directors={film?.directors}
      creditHref={film ? homeFilmPath(film.tmdb_id) : undefined}
      heading={
        <Heading
          as="h1"
          size={{ base: "3xl", lg: "4xl" }}
          lineHeight="1.1"
          mb={5}
          textWrap="balance"
        >
          Track what you watch. <Box as="br" hideBelow="lg" />
          Find what's next.
        </Heading>
      }
      description={
        <Text mb={6} fontSize="lg" textWrap="balance">
          See what's in theaters and coming soon, keep a watchlist, and log,
          rate and like what you've seen. Film data from TMDB.
        </Text>
      }
      actions={
        <>
          <Flex gap={5} align="center" flexWrap="wrap">
            <Button asChild variant="solid" css={pressArea()}>
              <RouterLink to="/register">Create account</RouterLink>
            </Button>
            <Link asChild color="tertiary" minH="24px" css={pressArea()}>
              <RouterLink to={signInPathFor("/", "")}>Sign in</RouterLink>
            </Link>
          </Flex>
          {notice && (
            <Text mt={3} fontSize="sm" fontWeight="semibold">
              {notice}
            </Text>
          )}
        </>
      }
    />
  );
}
