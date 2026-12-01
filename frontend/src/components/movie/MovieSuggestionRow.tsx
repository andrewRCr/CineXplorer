import { HStack, Image, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import type { MoviePickerItem } from "@/types/movie";

export function MovieSuggestionRow({ film }: { film: MoviePickerItem }) {
  return (
    <HStack as="span" gap="2">
      {film.posterPath ? (
        <Image
          src={`https://image.tmdb.org/t/p/w92${film.posterPath}`}
          alt=""
          w="8"
          h="12"
          objectFit="cover"
        />
      ) : (
        <PosterPlaceholder aria-label="Poster unavailable" w="8" h="12" />
      )}
      <Text as="span">
        {film.title}
        {film.year && <Text as="span"> ({film.year})</Text>}
      </Text>
    </HStack>
  );
}
