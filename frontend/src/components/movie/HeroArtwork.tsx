import { Box, Image } from "@chakra-ui/react";
import type { FeaturedMovie } from "@/services/movieService";

/**
 * where TMDB's original replaces w1280. Home's hero, left without a rule, takes the original for a large window when
 * it crops, and on any 2x screen through the image's `srcSet`. the large card takes it only in its wide layout, from
 * lg, on a screen of 2x or more. the film page's wide layout takes it for a large window or a dense screen; its narrow
 * layout never does, since w1280 covers a phone at 3x.
 */
const ORIGINAL_MEDIA = {
  card: "(min-width: 64em) and (min-resolution: 2dppx)",
  wide: "(min-width: 80rem), (min-resolution: 2dppx)",
  narrow: null,
} as const;
const HOME_CROPPED_MEDIA = "(min-width: 80rem), (min-height: 987px)";

export function HeroArtwork({
  path,
  contained,
  focusPoint,
  mirrored = false,
  sources,
  onError,
}: {
  path: string;
  contained: boolean;
  focusPoint?: FeaturedMovie["focus_point"];
  mirrored?: boolean;
  /** the large card's or the film page's rule for the image's sources; left out, Home's hero's */
  sources?: keyof typeof ORIGINAL_MEDIA;
  onError: () => void;
}) {
  // a mirrored film's point is given in the flipped frame, so the unflipped source sits at its mirror
  const flipped = mirrored && !contained;
  const x = focusPoint?.x ?? 50;
  const original = `https://image.tmdb.org/t/p/original${path}`;
  const w1280 = `https://image.tmdb.org/t/p/w1280${path}`;
  const originalMedia = sources
    ? ORIGINAL_MEDIA[sources]
    : contained
      ? null
      : HOME_CROPPED_MEDIA;
  return (
    <Box as="picture" position="absolute" inset={0}>
      {originalMedia && <source media={originalMedia} srcSet={original} />}
      <Image
        src={w1280}
        srcSet={sources ? undefined : `${w1280} 1x, ${original} 2x`}
        alt=""
        w="100%"
        h="100%"
        objectFit={contained ? "contain" : "cover"}
        objectPosition={
          contained
            ? "center"
            : `${flipped ? 100 - x : x}% ${focusPoint?.y ?? 28}%`
        }
        transform={flipped ? "scaleX(-1)" : undefined}
        onError={onError}
      />
    </Box>
  );
}
