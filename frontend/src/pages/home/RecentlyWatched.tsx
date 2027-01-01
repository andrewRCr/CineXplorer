import { Box, HStack, SimpleGrid, Text } from "@chakra-ui/react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { homeAccessQuery } from "@/lib/queries";
import type { ActivityPage } from "@/services/userMovieDataService";
import { FilmSection } from "@/components/movie/sections/FilmSection";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { filmOpeningClick } from "@/components/navigation/filmOpeningNote";
import { TextLink } from "@/components/common";
import { RatingStars } from "@/components/movie/RatingStars";
import { RewatchIcon } from "@/components/movie/RewatchIcon";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import { calendarDate } from "@/components/movie/library/calendarDate";
import { ROUTES } from "@/constants/routes";

export function RecentlyWatched({
  result,
}: {
  result: UseQueryResult<ActivityPage>;
}) {
  const { data: refusalOwner } = useQuery(homeAccessQuery("activity"));
  const viewings = result.data?.results ?? [];
  return (
    <FilmSection
      title="Recently watched"
      seeAll={ROUTES.HISTORY}
      result={result}
      films={viewings}
      accessRefused={typeof refusalOwner === "number"}
    >
      <SimpleGrid
        as="ul"
        columns={{ base: 1, md: 2 }}
        columnGap={6}
        listStyleType="none"
        m={0}
        p={0}
      >
        {viewings.map((viewing) => (
          <HStack
            as="li"
            key={viewing.id}
            align="start"
            gap={3}
            py={3}
            borderBottomWidth="1px"
            borderColor="border-subtle-01"
          >
            <TmdbPicture
              src={
                viewing.poster_path
                  ? `https://image.tmdb.org/t/p/w92${viewing.poster_path}`
                  : undefined
              }
              alt=""
              boxProps={{
                w: "12",
                aspectRatio: "2 / 3",
                flexShrink: 0,
                borderRadius: "sm",
              }}
              fallback={
                <PosterPlaceholder
                  w="100%"
                  h="100%"
                  aria-hidden="true"
                  focusable="false"
                />
              }
            />
            <Box minW={0}>
              <HStack gap={2} flexWrap="wrap">
                <TextLink
                  to={`/movie/${viewing.tmdb_id}?from=home`}
                  onClick={filmOpeningClick(viewing)}
                  color="foreground"
                  fontWeight="semibold"
                  minH="24px"
                  overflowWrap="anywhere"
                >
                  {viewing.title}
                </TextLink>
                {viewing.release_date && (
                  <Text color="on-muted" fontSize="sm">
                    {viewing.release_date.slice(0, 4)}
                  </Text>
                )}
              </HStack>
              <HStack gap={2} mt={1} flexWrap="wrap">
                {viewing.watched_on && (
                  <Text asChild color="on-muted" fontSize="sm">
                    <time dateTime={viewing.watched_on}>
                      {calendarDate(viewing.watched_on, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </time>
                  </Text>
                )}
                {viewing.rewatch && <RewatchIcon />}
                <RatingStars rating={viewing.rating} size="sm" />
              </HStack>
            </Box>
          </HStack>
        ))}
      </SimpleGrid>
    </FilmSection>
  );
}
