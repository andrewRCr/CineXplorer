import { useQuery } from "@tanstack/react-query";
import { movieDetailQuery } from "@/lib/queries";
import { useRef } from "react";
import { FilmLog } from "@/components/movie/tracking/FilmLog";
import { FilmPanel } from "@/components/movie/tracking/FilmPanel";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { useParams, useSearchParams } from "react-router";
import type {
  Genre,
  CastMember,
  CrewMember,
  ProductionCompany,
  SpokenLanguage,
} from "@/types/movie";
import CertificationBadge from "@/components/movie/CertificationBadge";
import { BackToCollectionLink } from "@/components/navigation";
import {
  Box,
  Flex,
  Heading,
  Text,
  Spinner,
  Stack,
  Separator,
  Image,
  Tag,
} from "@chakra-ui/react";
import MovieUserScore from "@/components/movie/MovieUserScore";

/* ============================================================
   MovieDetail component
   ============================================================ */
const MovieDetail = () => {
  const { id } = useParams<{ id: string }>();
  const {
    data: movie,
    error,
    isPending: isLoading,
  } = useQuery(movieDetailQuery(Number(id)));
  const reviewRef = useRef<HTMLButtonElement>(null);

  const [searchParams] = useSearchParams();

  /* ============================================================
       helper methods & derived data
       ============================================================ */

  // extract key crew members (creative leads)
  const director = movie?.crew?.find(
    (member: CrewMember) => member.job === "Director",
  );
  const writers = movie?.crew?.filter(
    (member: CrewMember) =>
      member.job && ["Writer", "Screenplay"].includes(member.job),
  );

  const jobPrefixMap: Record<string, string> = {
    Writer: "Written by",
    Screenplay: "Screenplay by",
  };

  const formattedReleaseDate = movie?.release_date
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

  /* ============================================================
       loading/error states
       ============================================================ */
  if (isLoading) {
    return (
      <Box maxW="6xl" mx="auto" p={4}>
        <BackToCollectionLink searchParams={searchParams} />
        <Flex align="center" justify="center" minH="60vh">
          <Spinner size="xl" />
        </Flex>
      </Box>
    );
  }

  // check for non-404 errors first (actual errors)
  const is404 = getErrorStatus(error) === 404;

  if (error && !is404) {
    return (
      <Box maxW="6xl" mx="auto" p={4}>
        <BackToCollectionLink searchParams={searchParams} />
        <Box
          minH="40vh"
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
        >
          <Heading as="h1" size="xl" mb={4}>
            Error Loading Movie
          </Heading>
          <Text color="on-muted">
            {error instanceof Error ? error.message : "Failed to load movie"}
          </Text>
        </Box>
      </Box>
    );
  }

  // 404 or no movie data - show not found
  if (is404 || !movie) {
    return (
      <Box maxW="6xl" mx="auto" p={4}>
        <BackToCollectionLink searchParams={searchParams} />
        <Box
          minH="40vh"
          display="flex"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
        >
          <Heading as="h1" size="xl" mb={4}>
            Movie Not Found
          </Heading>
          <Text color="on-muted">
            The movie you're looking for doesn't exist or has been removed.
          </Text>
        </Box>
      </Box>
    );
  }

  /* ============================================================
     main render
     ============================================================ */
  return (
    <Box maxW="6xl" mx="auto" p={4}>
      {/* back to results button */}
      <BackToCollectionLink searchParams={searchParams} />
      {/* header section */}
      <Flex gap={8} align="flex-start" mb={6}>
        {/* header: movie poster */}
        <Box flexShrink={0} width="180px">
          <Image
            src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
            alt={`Poster for ${movie.title}`}
            borderRadius="md"
            objectFit="cover"
          />
        </Box>
        <Stack gap={2} flex={1}>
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
      </Flex>

      <FilmPanel
        key={`panel:${movie.tmdb_id}`}
        movie={movie}
        reviewRef={reviewRef}
      />
      <FilmLog
        key={`log:${movie.tmdb_id}`}
        movie={movie}
        fallbackFocus={() => reviewRef.current}
      />
      <Separator mb={6} borderColor="border-subtle-01" />

      {/* overview section */}
      {movie.overview && (
        <Box mb={6}>
          <Heading size="md" mb={2}>
            Overview
          </Heading>
          <Text>{movie.overview}</Text>
        </Box>
      )}
      <Separator mb={6} borderColor="border-subtle-01" />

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
              minW="120px"
            >
              <Text fontWeight="bold">{actor.name}</Text>
              <Text fontSize="sm">as {actor.character}</Text>
            </Box>
          ))}
        </Flex>
      </Box>
      <Separator mb={6} borderColor="border-subtle-01" />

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
                minW="120px"
              >
                <Text fontWeight="bold">{member.name}</Text>
                <Text fontSize="sm">{member.job}</Text>
              </Box>
            ))}
        </Flex>
      </Box>
      <Separator mb={6} borderColor="border-subtle-01" />

      {/* production companies section */}
      <Box mb={6}>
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
    </Box>
  );
};

export default MovieDetail;
