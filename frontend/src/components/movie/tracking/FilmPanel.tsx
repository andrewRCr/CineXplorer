import { useId, useState, type Ref } from "react";
import { Box, Button, Flex, Link as ChakraLink, Text } from "@chakra-ui/react";
import { Link, useLocation } from "react-router";
import { LuLockKeyhole, LuPenLine } from "react-icons/lu";
import { markIcons } from "@/components/movie/markIcons";
import type { MovieDetail } from "@/types/movie";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import { touchTarget } from "@/theme/touch-target";
import { signInPathFor } from "@/utilities/returnPath";
import {
  isWatchedLocked,
  WATCHED_LOCK_EXPLANATION,
} from "@/components/movie/watchedLock";

import { FilmRating } from "./FilmRating";

interface FilmPanelProps {
  movie: MovieDetail;
  reviewRef?: Ref<HTMLButtonElement>;
}
export function FilmPanel({ movie, reviewRef }: FilmPanelProps) {
  const lockId = useId();
  const { status } = useAuthContext() ?? {};
  const { state, press } = useUserMovieState(
    movie.tmdb_id,
    movie.user_movie_data,
  );
  const { open } = useEntryDialog();
  const location = useLocation();
  const [showSignIn, setShowSignIn] = useState(false);
  const [showLock, setShowLock] = useState(false);
  const locked = isWatchedLocked(state);
  const authenticated = status === "authenticated";
  const allowAction = () => {
    if (authenticated) return true;
    if (status === "anonymous") setShowSignIn(true);
    return false;
  };
  const toggles = [
    {
      name: "Watched",
      field: "user_watched",
      icons: markIcons.watched,
    },
    { name: "Like", field: "user_liked", icons: markIcons.liked },
    {
      name: "Watchlist",
      field: "user_on_watchlist",
      icons: markIcons.watchlist,
    },
  ] as const;
  return (
    <Box
      as="section"
      aria-label="Your film"
      bg={{ lg: "layer-01" }}
      borderWidth={{ base: "1px", lg: "0" }}
      borderColor="border-subtle-01"
      borderRadius="md"
      p="2"
      mb="6"
    >
      <Flex direction="column" gap="2" justify="center" align="center">
        <Flex gap="2" align="center">
          {toggles.map(({ name, field, icons }) => {
            const isLocked = field === "user_watched" && locked;
            const pressed = state[field];
            const Icon = isLocked
              ? LuLockKeyhole
              : pressed
                ? icons.on
                : icons.off;
            return (
              <Button
                key={field}
                variant="subtle"
                css={touchTarget}
                // the three marks share one row on the narrowest phones too
                px={{ smDown: "2", lg: "1" }}
                flexDirection={{ lg: "column" }}
                gap={{ lg: "0.5" }}
                lineHeight={{ lg: "shorter" }}
                selected={pressed}
                aria-pressed={pressed}
                aria-disabled={!authenticated || isLocked || undefined}
                aria-describedby={isLocked ? lockId : undefined}
                _disabled={{ opacity: 1 }}
                onClick={() => {
                  if (!allowAction()) return;
                  if (isLocked) {
                    setShowLock(true);
                    return;
                  }
                  press(field, !pressed);
                }}
              >
                <Icon />
                {name}
              </Button>
            );
          })}
        </Flex>
        <Flex
          direction={{ lg: "column" }}
          gap="2"
          align="center"
          justify="center"
          maxW="full"
          w={{ lg: "full" }}
          wrap={{ base: "wrap", lg: "nowrap" }}
        >
          <FilmRating
            tmdbId={movie.tmdb_id}
            rating={state.user_rating}
            status={status}
            starSize={{ base: "48px", lg: "32px" }}
            allowAction={allowAction}
            onSave={(rating) => press("user_rating", rating)}
          />
          <Button
            ref={reviewRef}
            variant="outline"
            css={touchTarget}
            w={{ lg: "full" }}
            aria-disabled={!authenticated || undefined}
            _disabled={{ opacity: 1 }}
            onClick={() => {
              if (!allowAction()) return;
              open({
                film: {
                  tmdbId: movie.tmdb_id,
                  title: movie.title,
                  year: movie.release_date?.slice(0, 4) || null,
                  posterPath: movie.poster_path ?? null,
                },
                dateOn: false,
                filmChangeable: false,
              });
            }}
          >
            <LuPenLine />
            Review or log
          </Button>
        </Flex>
      </Flex>
      {locked && (
        <Box srOnly id={lockId}>
          {WATCHED_LOCK_EXPLANATION}
        </Box>
      )}
      {authenticated && locked && showLock && (
        <Text role="status" mt="2">
          {WATCHED_LOCK_EXPLANATION}
        </Text>
      )}
      {status === "anonymous" && showSignIn && (
        <Text role="status" mt="2">
          Sign in to mark films watched, rate and log them, and keep a
          watchlist.{" "}
          <ChakraLink asChild>
            <Link to={signInPathFor(location.pathname, location.search)}>
              Sign in
            </Link>
          </ChakraLink>
        </Text>
      )}
    </Box>
  );
}
