import { Fragment, type ReactNode, type RefCallback } from "react";
import { Box, Heading, Stack } from "@chakra-ui/react";
import CertificationBadge from "@/components/movie/CertificationBadge";
import MovieUserScore from "@/components/movie/MovieUserScore";
import type { MovieDetail } from "@/types/movie";

interface FilmTitleBlockProps {
  title?: string;
  titleRef?: RefCallback<HTMLElement>;
  detailsRef?: RefCallback<HTMLElement>;
  details?: {
    film: MovieDetail;
    wide: boolean;
    creditLine?: ReactNode;
    creditsBand?: ReactNode;
  };
}

const wrappingUnit = {
  display: "inline-block",
  verticalAlign: "middle",
  maxW: "full",
  overflowWrap: "anywhere",
} as const;

export function FilmTitleBlock({
  title,
  titleRef,
  detailsRef,
  details,
}: FilmTitleBlockProps) {
  return (
    <Stack gap={2}>
      {title !== undefined && (
        <Heading
          as="h1"
          ref={titleRef}
          size={{ base: "2xl", lg: "4xl" }}
          overflowWrap="anywhere"
        >
          {title}
        </Heading>
      )}
      {details && (
        <Stack gap={2} ref={detailsRef}>
          {details.creditLine}
          <FilmTitleFacts film={details.film} wide={details.wide} />
          {details.creditsBand}
        </Stack>
      )}
    </Stack>
  );
}

function FilmTitleFacts({ film, wide }: { film: MovieDetail; wide: boolean }) {
  // text of spaces alone shows nothing, so it is no fact and takes no separator
  const genres = (film.genres ?? [])
    .map((genre) => ({ ...genre, name: genre.name.trim() }))
    .filter((genre) => genre.name);
  const certificate = film.us_certification?.trim();
  const genreFact = [
    "genres",
    genres.length > 0 &&
      genres.map((genre, index) => (
        <Fragment key={genre.id}>
          {index > 0 && " "}
          <Box as="span" {...wrappingUnit}>
            {genre.name}
            {index < genres.length - 1 && ","}
          </Box>
        </Fragment>
      )),
  ] as const;
  const scoreFact = [
    "score",
    <MovieUserScore
      score={film.vote_average}
      voteCount={film.vote_count}
      presentation="detailed"
    />,
  ] as const;
  const runtime = film.runtime;
  const facts = [
    ["year", film.release_date?.slice(0, 4)],
    [
      "runtime",
      runtime ? `${Math.floor(runtime / 60)}h ${runtime % 60}m` : null,
    ],
    [
      "certificate",
      certificate && <CertificationBadge certification={certificate} />,
    ],
    ...(wide ? [genreFact, scoreFact] : [scoreFact, genreFact]),
  ] as const;

  return (
    <Box fontSize="sm" color="on-muted">
      {facts
        .filter(([, content]) => content)
        .map(([fact, content], index) => {
          const separateLine = !wide && fact === "genres";
          return (
            <Fragment key={fact}>
              {index > 0 && !separateLine && (
                <>
                  {" "}
                  <Box as="span" aria-hidden="true">
                    •
                  </Box>{" "}
                </>
              )}
              <Box
                as="span"
                {...(fact === "genres"
                  ? { display: separateLine ? "block" : "inline" }
                  : {
                      ...wrappingUnit,
                      css: {
                        "& > span": {
                          maxWidth: "full",
                          whiteSpace: "normal",
                        },
                      },
                    })}
              >
                {content}
              </Box>
            </Fragment>
          );
        })}
    </Box>
  );
}
