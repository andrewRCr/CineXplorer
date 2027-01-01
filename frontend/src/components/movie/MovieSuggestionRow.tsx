import { useId } from "react";
import { chakra, HStack, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import type { MoviePickerItem } from "@/types/movie";
import { directorCredit } from "./movieSuggestionName";
import { TmdbPicture } from "./TmdbPicture";

export function MovieSuggestionRow({ film }: { film: MoviePickerItem }) {
  const placeholderId = useId();
  const credit = film.year && directorCredit(film.directors);
  return (
    <HStack as="span" gap="2">
      <TmdbPicture
        src={
          film.posterPath
            ? `https://image.tmdb.org/t/p/w92${film.posterPath}`
            : undefined
        }
        alt=""
        // beside a long title or credit, the text gives way and the poster keeps its width
        boxProps={{ w: "8", h: "12", flexShrink: "0" }}
        fallback={
          <chakra.svg
            viewBox="0 0 500 750"
            w="8"
            h="12"
            bg="badge"
            role="img"
            aria-label="Poster unavailable"
          >
            {/* drawn by reference, so the lettering isn't read as text of the option, whose name doesn't hold it */}
            <defs display="none">
              <PosterPlaceholder id={placeholderId} />
            </defs>
            <use href={`#${placeholderId}`} />
          </chakra.svg>
        }
      />
      {/* the text may shrink below its directors' width, so a long credit clips rather than widening the row */}
      <Text as="span" minW="0">
        {film.title}
        {film.year && <Text as="span"> ({film.year})</Text>}
        {credit && (
          <>
            {" "}
            <Text
              as="span"
              // the credit keeps to one line: after the year when it fits, else on its own
              display="inline-flex"
              maxW="full"
              fontSize="xs"
              color="on-muted"
              // a highlighted option sets its own text color, so the directors take it too
              css={{
                '[role="option"]:is([aria-selected="true"]:not([data-part="item"]), [data-highlighted]) &':
                  {
                    color: "inherit",
                  },
              }}
            >
              {/* clipping inside a flex item keeps the credit on the title's baseline, which an
                  inline block that clips its own text loses in some browsers */}
              <Text as="span" minW="0" truncate>
                {credit}
              </Text>
            </Text>
          </>
        )}
      </Text>
    </HStack>
  );
}
