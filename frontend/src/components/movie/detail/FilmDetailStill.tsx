import { Box, Theme } from "@chakra-ui/react";
import { HeroArtwork } from "@/components/movie/HeroArtwork";
import type { MovieDetail } from "@/types/movie";

export function FilmDetailStill({
  path,
  height,
  aim,
  sources,
  onError,
}: {
  path: string;
  height: string;
  aim: MovieDetail["backdrop_aim"];
  sources: "narrow" | "wide";
  onError: () => void;
}) {
  return (
    <Box w="full" position="relative" h={height}>
      <Theme appearance="dark" bg="background" position="absolute" inset={0}>
        <HeroArtwork
          path={path}
          contained={false}
          aim={aim}
          sources={sources}
          onError={onError}
        />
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
