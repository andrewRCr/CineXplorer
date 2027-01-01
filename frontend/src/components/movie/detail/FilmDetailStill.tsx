import { Box, Theme } from "@chakra-ui/react";
import { HeroArtwork } from "@/components/movie/HeroArtwork";
import type { PictureReveal } from "@/components/movie/TmdbPicture";
import type { MovieDetail } from "@/types/movie";

export function FilmDetailStill({
  path,
  height,
  aim,
  sources,
  reveal,
  onError,
}: {
  path: string | undefined;
  height: string;
  aim: MovieDetail["backdrop_aim"];
  sources: "narrow" | "wide";
  reveal: PictureReveal;
  onError: (keptPrevious: boolean) => void;
}) {
  return (
    <Box w="full" position="relative" h={height}>
      <Theme appearance="dark" bg="background" position="absolute" inset={0}>
        {path && (
          <HeroArtwork
            path={path}
            contained={false}
            aim={aim}
            sources={sources}
            reveal={reveal}
            keepPrevious
            onError={onError}
          />
        )}
      </Theme>
      <Box
        position="absolute"
        inset={0}
        pointerEvents="none"
        css={{
          backgroundImage:
            "linear-gradient(to bottom, transparent 55%, {colors.background})",
        }}
      />
    </Box>
  );
}
