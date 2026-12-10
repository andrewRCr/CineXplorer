import { useRef, useState } from "react";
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
import PosterPlaceholder from "@/assets/PosterPlaceholder";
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
import { FilmDetailStill } from "./FilmDetailStill";

const WIDE_POSTER_WIDTH = 220;
const WIDE_POSTER_HEIGHT = WIDE_POSTER_WIDTH * (3 / 2);
const WIDE_POSTER_OVERLAP = 132;
const COLUMN_GAP = "8";

interface FilmDetailProps {
  movie: MovieDetail;
}

export function FilmDetail({ movie }: FilmDetailProps) {
  const reviewRef = useRef<HTMLButtonElement>(null);
  const [searchParams] = useSearchParams();
  const wide =
    useBreakpointValue({ base: false, lg: true }, { ssr: false }) ?? false;
  const [stillFailed, setStillFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const stillPath = stillFailed ? null : movie.backdrop_path;
  const posterPath = posterFailed ? null : movie.poster_path;
  const posterSrc = `https://image.tmdb.org/t/p/w342${posterPath}`;
  const posterName = `Poster for ${movie.title}`;
  const posterWidth = wide ? `${WIDE_POSTER_WIDTH}px` : "92px";
  const overlap = wide && stillPath ? WIDE_POSTER_OVERLAP : 0;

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
      gridRow={wide ? 2 : undefined}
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
      gridRow={wide ? (movie.overview ? 3 : 2) : undefined}
    >
      <FilmPanel movie={movie} reviewRef={reviewRef} />
    </Box>
  );

  return (
    <Box w="full" flex="1" position="relative" isolation="isolate">
      {stillPath && (
        <FilmDetailStill
          path={stillPath}
          wide={wide}
          onError={() => setStillFailed(true)}
        />
      )}
      <Container
        {...pageContainerProps}
        position={overlap ? "absolute" : undefined}
        top={overlap ? 0 : undefined}
        insetX={overlap ? 0 : undefined}
        zIndex={overlap ? 2 : undefined}
        pt={4}
        pb={overlap ? undefined : 4}
      >
        <Box bg="background" w="fit-content" borderRadius="md">
          <BackToCollectionLink searchParams={searchParams} mb={0} />
        </Box>
      </Container>
      <Container {...pageContainerProps}>
        <Grid
          templateColumns={`${posterWidth} minmax(0, 1fr)`}
          templateRows={
            wide ? `repeat(${movie.overview ? 3 : 2}, auto) 1fr` : undefined
          }
          columnGap={COLUMN_GAP}
        >
          <Box
            key="poster"
            gridColumn={1}
            gridRow={wide ? "1 / -1" : 1}
            alignSelf="start"
            w="full"
            aspectRatio="2 / 3"
            borderRadius="md"
            overflow="hidden"
            mt={overlap ? `-${overlap}px` : undefined}
            zIndex={overlap ? 1 : undefined}
          >
            {posterPath ? (
              <Image
                src={posterSrc}
                srcSet={
                  wide
                    ? `${posterSrc} 1x, https://image.tmdb.org/t/p/w500${posterPath} 2x`
                    : undefined
                }
                alt={posterName}
                w="full"
                h="full"
                objectFit="cover"
                onError={() => setPosterFailed(true)}
              />
            ) : (
              <PosterPlaceholder w="full" h="full" aria-label={posterName} />
            )}
          </Box>
          <Stack key="title" gridColumn={2} gridRow={1} gap={2} mb={6}>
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
            gridRow={wide ? "1 / -1" : undefined}
            alignSelf="start"
            mt={
              wide
                ? `calc(${WIDE_POSTER_HEIGHT - overlap}px + {spacing.${COLUMN_GAP}})`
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
      </Container>
      <Container {...pageContainerProps} pb={4}>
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
        <FilmLog movie={movie} fallbackFocus={() => reviewRef.current} />
      </Container>
    </Box>
  );
}
