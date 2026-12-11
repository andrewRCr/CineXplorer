import { useId, useState, type Ref } from "react";
import { Box, Button, Flex, Link as ChakraLink, Text } from "@chakra-ui/react";
import { Link, useLocation } from "react-router";
import { LuEye, LuHeart, LuLockKeyhole, LuPenLine } from "react-icons/lu";
import { RiPlayListAddLine } from "react-icons/ri";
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
      icon: locked ? <LuLockKeyhole /> : <LuEye />,
    },
    { name: "Like", field: "user_liked", icon: <LuHeart /> },
    {
      name: "Watchlist",
      field: "user_on_watchlist",
      icon: <RiPlayListAddLine />,
    },
  ] as const;
  return (
    <Box
      as="section"
      aria-label="Your film"
      borderWidth="1px"
      borderColor="border-subtle-01"
      borderRadius="md"
      p="2"
      mb="6"
    >
      <Flex
        direction={{ base: "column", lg: "row" }}
        gap="2"
        justify="center"
        align="center"
      >
        <Flex gap="2" align="center">
          {toggles.map(({ name, field, icon }) => {
            const isLocked = field === "user_watched" && locked;
            return (
              <Button
                key={field}
                variant="subtle"
                css={touchTarget}
                // the three marks share one row on the narrowest phones too
                px={{ smDown: "2" }}
                selected={state[field]}
                aria-pressed={state[field]}
                aria-disabled={!authenticated || isLocked || undefined}
                aria-describedby={isLocked ? lockId : undefined}
                _disabled={{ opacity: 1 }}
                onClick={() => {
                  if (!allowAction()) return;
                  if (isLocked) {
                    setShowLock(true);
                    return;
                  }
                  press(field, !state[field]);
                }}
              >
                {icon}
                {name}
              </Button>
            );
          })}
        </Flex>
        <Flex gap="2" align="center">
          <FilmRating
            tmdbId={movie.tmdb_id}
            rating={state.user_rating}
            status={status}
            allowAction={allowAction}
            onSave={(rating) => press("user_rating", rating)}
          />
          <Button
            ref={reviewRef}
            variant="outline"
            css={touchTarget}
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
