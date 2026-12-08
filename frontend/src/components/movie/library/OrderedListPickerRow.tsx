import { Box, Image, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import type { MovieListItem } from "@/types/movie";

export function OrderedListPickerRow({
  film,
  status,
}: {
  film: MovieListItem;
  status: string;
}) {
  const year = film.release_date?.slice(0, 4);
  return (
    <>
      {film.poster_path ? (
        <Image
          src={`https://image.tmdb.org/t/p/w92${film.poster_path}`}
          alt=""
          draggable={false}
          loading="lazy"
          w="8"
          h="12"
          flexShrink="0"
          objectFit="cover"
          borderRadius="sm"
        />
      ) : (
        <PosterPlaceholder aria-hidden="true" w="8" h="12" flexShrink="0" />
      )}
      <Box flex="1" minW="0">
        <Text fontWeight="semibold" overflowWrap="anywhere">
          {film.title}
        </Text>
        {year && <Text color="on-muted">{year}</Text>}
        {status && <Text color="on-muted">{status}</Text>}
      </Box>
    </>
  );
}
