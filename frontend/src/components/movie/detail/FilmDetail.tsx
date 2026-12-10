import type { RefObject } from "react";
import { useSearchParams } from "react-router";
import {
  Box,
  Container,
  Flex,
  Grid,
  Heading,
  Image,
  Stack,
  Tag,
  Text,
  useBreakpointValue,
} from "@chakra-ui/react";
import { pageContainerProps } from "@/components/layout/pageContainer";
import CertificationBadge from "@/components/movie/CertificationBadge";
import MovieUserScore from "@/components/movie/MovieUserScore";
import { FilmLog } from "@/components/movie/tracking/FilmLog";
import { FilmPanel } from "@/components/movie/tracking/FilmPanel";
import { BackToCollectionLink } from "@/components/navigation";
import type {
  CastMember,
  CrewMember,
  Genre,
  MovieDetail,
  ProductionCompany,
  SpokenLanguage,
} from "@/types/movie";

const WIDE_POSTER_WIDTH = 220;
const WIDE_POSTER_HEIGHT = WIDE_POSTER_WIDTH * (3 / 2);
const COLUMN_GAP = "8";

interface FilmDetailProps {
  movie: MovieDetail;
  reviewRef: RefObject<HTMLButtonElement | null>;
}

export function FilmDetail({ movie, reviewRef }: FilmDetailProps) {
  const [searchParams] = useSearchParams();
  const wide = useBreakpointValue({ base: false, lg: true }, { ssr: false });
  const posterWidth = wide ? `${WIDE_POSTER_WIDTH}px` : "92px";

  // extract key crew members (creative leads)
  const director = movie.crew?.find(
    (member: CrewMember) => member.job === "Director",
  );
  const writers = movie.crew?.filter(
    (member: CrewMember) =>
      member.job && ["Writer", "Screenplay"].includes(member.job),
  );

  const jobPrefixMap: Record<string, string> = {
    Writer: "Written by",
    Screenplay: "Screenplay by",
  };

  const formattedReleaseDate = movie.release_date
    ? (() => {
        // parse ISO date (YYYY-MM-DD) without timezone conversion
        // using new Date(iso_string) causes timezone shifts (e.g., "1980-01-01" → "12/31/1979" in US Eastern)
        // solution: parse components directly to avoid UTC → local timezone conversion
        const dateParts = movie.release_date.split("-");
        if (dateParts.length !== 3) return "";

        const year = Number.parseInt(dateParts[0] ?? "", 10);
        const month = Number.parseInt(dateParts[1] ?? "", 10);
        const day = Number.parseInt(dateParts[2] ?? "", 10);

        if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
          return "";
        }

        return `${month}/${day}/${year}`;
      })()
    : "";

  const overview = movie.overview && (
    <Box
      key="overview"
      gridColumn={wide ? 2 : "1 / -1"}
      gridRow={wide ? 3 : undefined}
      mb={6}
    >
      <Heading size="md" mb={2}>
        Overview
      </Heading>
      <Text>{movie.overview}</Text>
    </Box>
  );
  const actions = (
    <Box
      key="actions"
      gridColumn={wide ? 2 : "1 / -1"}
      gridRow={wide ? (movie.overview ? 4 : 3) : undefined}
    >
      <FilmPanel
        key={`panel:${movie.tmdb_id}`}
        movie={movie}
        reviewRef={reviewRef}
      />
    </Box>
  );

  return (
    <Container {...pageContainerProps} flex="1">
      <Box maxW="6xl" mx="auto" p={4}>
        <Grid
          templateColumns={`${posterWidth} minmax(0, 1fr)`}
          templateRows={
            wide ? `repeat(${movie.overview ? 4 : 3}, auto) 1fr` : undefined
          }
          columnGap={COLUMN_GAP}
        >
          <Box key="back" gridColumn="1 / -1" gridRow={1}>
            <BackToCollectionLink searchParams={searchParams} />
          </Box>
          <Image
            key="poster"
            gridColumn={1}
            gridRow={wide ? "2 / -1" : 2}
            alignSelf="start"
            width="full"
            aspectRatio="2 / 3"
            src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
            alt={`Poster for ${movie.title}`}
            borderRadius="md"
            objectFit="cover"
          />
          <Stack key="title" gridColumn={2} gridRow={2} gap={2} mb={6}>
            {/* header: movie title */}
            <Heading as="h1" size="lg">
              {movie.title}
            </Heading>
            {/* header: release date */}
            <Text fontSize="md" color="on-muted">
              {formattedReleaseDate}
            </Text>
            {/* header: genres */}
            <Flex gap={2} wrap="wrap" justify="center" align="center">
              {movie.genres?.map((genre: Genre) => (
                <Tag.Root
                  key={genre.id}
                  bg="badge"
                  color="on-badge"
                  boxShadow="none"
                >
                  <Tag.Label>{genre.name}</Tag.Label>
                </Tag.Root>
              ))}
            </Flex>
            {/* header: spoken languages */}
            {movie.spoken_languages && movie.spoken_languages.length > 0 && (
              <Text fontSize="sm" color="on-muted">
                {movie.spoken_languages
                  .map((lang: SpokenLanguage) => lang.english_name)
                  .join(", ")}
              </Text>
            )}
            {/* header: certification & runtime */}
            {(movie.us_certification || movie.runtime) && (
              <Flex align="center" gap={2} fontSize="sm" color="on-muted">
                <CertificationBadge certification={movie.us_certification} />
                {movie.us_certification && movie.runtime && <Text>·</Text>}
                {movie.runtime && (
                  <Text>
                    {Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m
                  </Text>
                )}
              </Flex>
            )}
            {/* header: user score */}
            <Text fontWeight="bold">
              User Score:{" "}
              <MovieUserScore
                score={movie.vote_average}
                voteCount={movie.vote_count}
                presentation="detailed"
              />
            </Text>
            {/* header: key crew section (creative leads) */}
            <Box mt={2}>
              {director && (
                <Text>
                  Directed by <strong>{director.name}</strong>
                </Text>
              )}
              {/* group writers by job and use custom prefix */}
              {["Writer", "Screenplay"].map((job) => {
                const jobWriters = writers?.filter(
                  (w: CrewMember) => w.job === job,
                );
                return jobWriters && jobWriters.length > 0 ? (
                  <Text key={job}>
                    {jobPrefixMap[job]}{" "}
                    <strong>
                      {jobWriters.map((w: CrewMember) => w.name).join(", ")}
                    </strong>
                  </Text>
                ) : null;
              })}
            </Box>
          </Stack>
          {wide ? [overview, actions] : [actions, overview]}
          {/* production companies section */}
          <Box
            key="companies"
            gridColumn={wide ? 1 : "1 / -1"}
            gridRow={wide ? "2 / -1" : undefined}
            alignSelf="start"
            mt={
              wide
                ? `calc(${WIDE_POSTER_HEIGHT}px + {spacing.${COLUMN_GAP}})`
                : undefined
            }
            mb={6}
          >
            <Heading size="md" mb={2}>
              Production Companies
            </Heading>
            <Flex gap={2} wrap="wrap" justify="center">
              {movie.production_companies?.map(
                (company: ProductionCompany, idx: number) => (
                  <Tag.Root
                    key={company.id || idx}
                    bg="badge"
                    color="on-badge"
                    boxShadow="none"
                  >
                    <Tag.Label>{company.name}</Tag.Label>
                  </Tag.Root>
                ),
              )}
            </Flex>
          </Box>
        </Grid>
        {/* cast section */}
        <Box mb={6}>
          <Heading size="md" mb={2}>
            Cast
          </Heading>
          <Flex gap={4} wrap="wrap" justify="center">
            {/* show top N cast members */}
            {movie.cast?.slice(0, 5).map((actor: CastMember, idx: number) => (
              <Box
                key={actor.id || idx}
                bg="layer-01"
                p={2}
                borderRadius="md"
                minW="calc({sizes.24} + {sizes.6})"
              >
                <Text fontWeight="bold">{actor.name}</Text>
                <Text fontSize="sm">as {actor.character}</Text>
              </Box>
            ))}
          </Flex>
        </Box>

        {/* crew section */}
        <Box mb={6}>
          <Heading size="md" mb={2}>
            Crew
          </Heading>
          <Flex gap={4} wrap="wrap" justify="center">
            {/* filter for key roles: Director, Writer, etc */}
            {movie.crew
              ?.filter(
                (member: CrewMember) =>
                  member.job &&
                  [
                    "Director",
                    "Writer",
                    "Screenplay",
                    "Director of Photography",
                    "Editor",
                    "Composer",
                  ].includes(member.job),
              )
              .map((member: CrewMember) => (
                <Box
                  key={`${member.id}-${member.job}`}
                  bg="layer-01"
                  p={2}
                  borderRadius="md"
                  minW="calc({sizes.24} + {sizes.6})"
                >
                  <Text fontWeight="bold">{member.name}</Text>
                  <Text fontSize="sm">{member.job}</Text>
                </Box>
              ))}
          </Flex>
        </Box>
        <FilmLog
          key={`log:${movie.tmdb_id}`}
          movie={movie}
          fallbackFocus={() => reviewRef.current}
        />
      </Box>
    </Container>
  );
}
