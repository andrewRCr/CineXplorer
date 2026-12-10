import { Box, Theme } from "@chakra-ui/react";
import { HeroArtwork } from "@/components/movie/HeroArtwork";

export function FilmDetailStill({
  path,
  wide,
  onError,
}: {
  path: string;
  wide: boolean;
  onError: () => void;
}) {
  return (
    <Box
      w="full"
      position="relative"
      h={wide ? "clamp(300px, 23.4375vw, 440px)" : undefined}
      aspectRatio={wide ? undefined : "16 / 9"}
    >
      <Theme appearance="dark" bg="background" position="absolute" inset={0}>
        <HeroArtwork
          path={path}
          contained={!wide}
          sources={wide ? "wide" : "narrow"}
          onError={onError}
        />
      </Theme>
      {wide && (
        <Box
          position="absolute"
          inset={0}
          pointerEvents="none"
          css={{
            backgroundImage:
              "linear-gradient(to bottom, transparent 55%, {colors.background})",
          }}
        />
      )}
    </Box>
  );
}
