import { Box, Stack, Text } from "@chakra-ui/react";
import { calendarDate } from "@/components/movie/library/calendarDate";
import { touchTarget } from "@/theme/touch-target";
import type { MovieDetail } from "@/types/movie";
import { TmdbLink } from "./TmdbLink";

interface FilmFactsProps {
  movie: MovieDetail;
}

type Fact = [label: string, value: string];

function namedFact(label: string, names: string[] = []): Fact {
  const named = names.map((name) => name.trim()).filter(Boolean);
  const shown = named.slice(0, 3).join(", ");
  const remaining = named.length - 3;
  return [
    named.length === 1 ? label : `${label}s`,
    remaining > 0 ? `${shown} +${remaining}` : shown,
  ];
}

export function FilmFacts({ movie }: FilmFactsProps) {
  const released = movie.release_date
    ? calendarDate(movie.release_date, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";
  const facts: Fact[] = [
    ["Released", released],
    namedFact(
      "Language",
      movie.spoken_languages?.map((language) => language.english_name),
    ),
    namedFact(
      "Studio",
      movie.production_companies?.map((company) => company.name),
    ),
  ];
  const shown = facts.filter(([, value]) => value);

  return (
    <Stack gap={2}>
      {shown.length > 0 && (
        <Stack as="dl" gap={2} textStyle="sm">
          {shown.map(([label, value]) => (
            <Box key={label}>
              <Text as="dt" color="on-muted">
                {label}
              </Text>
              <Text as="dd" overflowWrap="anywhere">
                {value}
              </Text>
            </Box>
          ))}
        </Stack>
      )}
      <TmdbLink
        path={`/movie/${movie.tmdb_id}`}
        alignSelf="start"
        textStyle="sm"
        minH="max({sizes.6}, 24px)"
        css={touchTarget}
      >
        More on TMDB
      </TmdbLink>
    </Stack>
  );
}
