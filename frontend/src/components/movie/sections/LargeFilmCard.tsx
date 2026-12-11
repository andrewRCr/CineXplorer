import { Flex, Heading, Link, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router";
import type { MovieListItem } from "@/types/movie";
import { homeFilmPath } from "@/utilities/filmLinks";
import { genreOptions } from "@/constants/browseOptions";
import { HeroArtwork } from "../HeroArtwork";

export function LargeFilmCard({
  film,
  artworkPath,
  onArtworkError,
}: {
  film: MovieListItem;
  artworkPath: string | null;
  onArtworkError: () => void;
}) {
  const facts = [
    film.release_date?.slice(0, 4),
    film.runtime ? `${film.runtime} min` : null,
    ...(film.genre_ids ?? []).map(
      (id) => genreOptions.find((genre) => genre.value === String(id))?.label,
    ),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      asChild
      color="foreground"
      display="block"
      position="relative"
      textDecoration="none"
      bg="layer-01"
      borderRadius="lg"
      overflow="hidden"
      h={{ base: "260px", lg: "320px" }}
      _hover={{ textDecoration: "none" }}
    >
      <RouterLink to={homeFilmPath(film.tmdb_id)}>
        {artworkPath && (
          <HeroArtwork
            key={artworkPath}
            path={artworkPath}
            sources="card"
            contained={false}
            onError={onArtworkError}
          />
        )}
        <Flex
          position="absolute"
          left={0}
          bottom={{ base: 0, lg: "24px" }}
          w="100%"
          maxW={{ lg: "500px" }}
          maxH={{ base: "100%", lg: "calc(100% - 24px)" }}
          bg="background/90"
          direction="column"
          justify="flex-end"
          gap="4px"
          p="24px"
          overflow="hidden"
        >
          <Text color="on-muted" textStyle="sm" flexShrink={0}>
            {film.user_movie_data?.user_next_up
              ? "Next up on your watchlist"
              : "On your watchlist"}
          </Text>
          <Heading
            as="h3"
            color="foreground"
            size={{ base: "2xl", lg: "3xl" }}
            lineHeight={{ base: "28px", lg: "38px" }}
            overflowWrap="anywhere"
            flexShrink={0}
          >
            {film.title}
          </Heading>
          {facts && (
            <Text color="on-muted" textStyle="sm" truncate flexShrink={0}>
              {facts}
            </Text>
          )}
          {film.overview && (
            <Text
              color="foreground"
              textStyle="sm"
              lineClamp={2}
              minH={0}
              // hide any partial overview line when the title takes its space
              clipPath="inset(0 0 mod(100%, 1lh) 0)"
            >
              {film.overview}
            </Text>
          )}
        </Flex>
      </RouterLink>
    </Link>
  );
}
