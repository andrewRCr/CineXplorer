import { Box, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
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
      <TmdbPicture
        src={
          film.poster_path
            ? `https://image.tmdb.org/t/p/w92${film.poster_path}`
            : undefined
        }
        alt=""
        boxProps={{
          w: "8",
          h: "12",
          flexShrink: "0",
          borderRadius: film.poster_path ? "sm" : undefined,
        }}
        imageProps={{ draggable: false, loading: "lazy" }}
        fallback={<PosterPlaceholder aria-hidden="true" w="8" h="12" />}
      />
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
