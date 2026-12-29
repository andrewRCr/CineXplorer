import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, Link as RouterLink } from "react-router";
import { Box, Button, Flex, Grid, Heading, Link, Text } from "@chakra-ui/react";
import { useDemoStart } from "@/hooks/auth/useDemoStart";
import { announce } from "@/lib/announcer";
import { featuredFilmIdFrom, featuredFilmQuery } from "@/lib/queries";
import { FilmHero } from "@/components/movie/FilmHero";
import { pressArea } from "@/theme/touch-target";
import { homeFilmPath } from "@/utilities/filmLinks";
import { signInPathFor } from "@/utilities/returnPath";

export const DEMO_ENDED = "Your demo has ended. You can start a new one.";

/**
 * the signed-out pitch. the line under its actions says that the demo needs no sign-up, or why there is none: `notice` as
 * the page opens, then what a press on "Try the demo" was refused with. screen readers are told those too
 */
export function HomeHero({
  notice,
  onStart,
}: {
  notice?: string;
  /** told as a start begins, before anything on the page changes */
  onStart?: () => void;
}) {
  const [params] = useSearchParams();
  const [message, setMessage] = useState(notice);
  useEffect(() => {
    if (message) announce(message);
  }, [message]);
  const { startDemo, isStarting } = useDemoStart(setMessage);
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
            <Button
              variant="solid"
              css={pressArea()}
              aria-disabled={isStarting || undefined}
              _disabled={{ opacity: 0.75, cursor: "progress" }}
              onClick={() => {
                if (isStarting) return;
                setMessage(undefined);
                onStart?.();
                void startDemo();
              }}
            >
              {isStarting ? "Making your demo…" : "Try the demo"}
            </Button>
            <Button asChild variant="outline" css={pressArea()}>
              <RouterLink to="/register">Create account</RouterLink>
            </Button>
            <Link asChild color="tertiary" minH="24px" css={pressArea()}>
              <RouterLink to={signInPathFor("/", "")}>Sign in</RouterLink>
            </Link>
          </Flex>
          {/* the longest message is drawn unseen behind the line, so that nothing moves when it changes */}
          <Grid
            mt={3}
            fontSize="sm"
            data-longest={DEMO_ENDED}
            css={{ "& > *, &::before": { gridArea: "1 / 1" } }}
            _before={{
              content: "attr(data-longest)",
              fontWeight: "semibold",
              visibility: "hidden",
            }}
          >
            <Text
              color={message ? "foreground" : "on-muted"}
              fontWeight={message ? "semibold" : "normal"}
            >
              {message ?? "The demo needs no sign-up."}
            </Text>
          </Grid>
        </>
      }
    />
  );
}
