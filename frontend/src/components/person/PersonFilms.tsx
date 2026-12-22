import { useId, useMemo } from "react";
import { Box, Button, Flex, Heading, Text } from "@chakra-ui/react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { CardGrid } from "@/components/movie/collection/shared/CardGrid";
import { BackStepPlace } from "@/components/navigation/useBackStepLink";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useConfirmedMovieRecords } from "@/hooks/movie/useUserMovieState";
import { touchTarget } from "@/theme/touch-target";
import type { MovieListItem, PersonDetail } from "@/types/movie";
import { filmCaption, hasFilmCaptions } from "./filmCaption";
import { personRoleNames, type PersonRole } from "./personRoleNames";

const captionHeight = 20;
const roleOrder = Object.keys(personRoleNames);

export function PersonFilms({ films }: { films: PersonDetail["films"] }) {
  const headingId = useId();
  const auth = useAuthContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { roles, roleCounts, filmsById } = useMemo(() => {
    // the grid includes smaller credits that the person's heading can omit
    const counts = new Map<PersonRole, number>();
    const byId = new Map<number, PersonDetail["films"][number]>();
    for (const film of films) {
      byId.set(film.tmdb_id, film);
      for (const role of film.roles) {
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
    }
    return {
      roles: new Set(counts.keys()),
      filmsById: byId,
      roleCounts: [...counts].sort(
        ([a, aCount], [b, bCount]) =>
          bCount - aCount || roleOrder.indexOf(a) - roleOrder.indexOf(b),
      ),
    };
  }, [films]);
  const requestedRole = searchParams.get("role");
  const role = roleCounts.find(([key]) => key === requestedRole)?.[0];
  const visibleFilms = useMemo(
    () => (role ? films.filter((film) => film.roles.includes(role)) : films),
    [films, role],
  );
  const underCard = hasFilmCaptions(roles, role)
    ? {
        height: captionHeight,
        render: ({ tmdb_id }: MovieListItem) => {
          const film = filmsById.get(tmdb_id);
          const caption = film ? filmCaption(roles, film, role) : null;
          return caption ? (
            <Text
              color="on-muted"
              fontFamily="body"
              fontSize="13px"
              lineHeight={`${captionHeight}px`}
              truncate
            >
              {caption}
            </Text>
          ) : null;
        },
      }
    : undefined;

  function selectRole(nextRole?: PersonRole) {
    const next = new URLSearchParams(searchParams);
    const state: unknown = location.state;
    if (nextRole) next.set("role", nextRole);
    else next.delete("role");
    void navigate(
      { search: next.toString(), hash: location.hash },
      { replace: true, state, preventScrollReset: true },
    );
  }

  return (
    <Box as="section" aria-labelledby={headingId} mt={{ base: "7", md: "9" }}>
      <Flex align="center" wrap="wrap" gap="3" mb="3">
        <Heading as="h2" id={headingId} size="md">
          Films
        </Heading>
        {roles.size > 1 && (
          <Flex
            role="group"
            aria-label="Role"
            wrap="wrap"
            gap="1"
            flexBasis={{ base: "full", md: "auto" }}
            order={{ base: 1, md: 0 }}
          >
            <Button
              size="sm"
              variant="subtle"
              css={touchTarget}
              selected={role === undefined}
              aria-pressed={role === undefined}
              onClick={() => selectRole()}
            >
              All
            </Button>
            {roleCounts.map(([key, count]) => (
              <Button
                key={key}
                size="sm"
                variant="subtle"
                css={touchTarget}
                selected={role === key}
                aria-pressed={role === key}
                onClick={() => selectRole(key)}
              >
                {personRoleNames[key]} ({count})
              </Button>
            ))}
          </Flex>
        )}
        {auth?.status === "authenticated" && (
          <SeenFilmCount films={visibleFilms} />
        )}
      </Flex>
      {visibleFilms.length > 0 ? (
        <BackStepPlace value="films">
          <CardGrid movies={visibleFilms} underCard={underCard} />
        </BackStepPlace>
      ) : (
        <Text color="on-muted" fontSize="sm">
          No films to show.
        </Text>
      )}
    </Box>
  );
}

function SeenFilmCount({ films }: { films: PersonDetail["films"] }) {
  const records = useConfirmedMovieRecords();
  const { seen, total } = useMemo(() => {
    const watched = new Map<number, boolean>();
    // cards apply confirmed records in cache order, so the last one for each film wins
    for (const record of records) {
      if (record) watched.set(record.tmdb_id, record.user_watched);
    }
    let seen = 0;
    let total = 0;
    for (const film of films) {
      if (!film.released) continue;
      total++;
      if (watched.get(film.tmdb_id) ?? film.user_movie_data?.user_watched)
        seen++;
    }
    return { seen, total };
  }, [films, records]);

  if (total === 0) return null;
  return (
    <Text ms="auto" color="on-muted" fontSize="sm" whiteSpace="nowrap">
      Seen {seen} of {total}
    </Text>
  );
}
