import { useId } from "react";
import { Box, Heading, Text } from "@chakra-ui/react";
import { CardGrid } from "@/components/movie/collection/shared/CardGrid";
import type { MovieListItem, PersonDetail } from "@/types/movie";
import { filmCaption, hasFilmCaptions } from "./filmCaption";

const captionHeight = 20;

export function PersonFilms({ films }: { films: PersonDetail["films"] }) {
  const headingId = useId();
  // header roles can omit smaller credits that still need captions in the grid
  const roles = new Set(films.flatMap((film) => film.roles));
  const filmsById = new Map(films.map((film) => [film.tmdb_id, film]));
  const underCard = hasFilmCaptions(roles)
    ? {
        height: captionHeight,
        render: ({ tmdb_id }: MovieListItem) => {
          const film = filmsById.get(tmdb_id);
          const caption = film ? filmCaption(roles, film) : null;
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

  return (
    <Box as="section" aria-labelledby={headingId} mt={{ base: "7", md: "9" }}>
      <Heading as="h2" id={headingId} size="md" mb="3">
        Films
      </Heading>
      {films.length > 0 ? (
        <CardGrid movies={films} underCard={underCard} />
      ) : (
        <Text color="on-muted" fontSize="sm">
          No films to show.
        </Text>
      )}
    </Box>
  );
}
