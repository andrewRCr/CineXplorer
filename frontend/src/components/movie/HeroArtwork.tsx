import type { FeaturedMovie } from "@/services/movieService";
import type { MovieDetail } from "@/types/movie";
import { TmdbPicture, type PictureReveal } from "./TmdbPicture";

/**
 * where TMDB's original replaces w1280. Home's hero uses w1280 below 48rem. from 48rem it offers the original as the
 * 2x candidate, and uses it for a large window when it crops. the large card takes it only in its wide layout, from
 * lg, on a screen of 2x or more. the film page's wide layout takes it for a large window or a dense screen, and its
 * narrow layout uses w1280.
 */
const ORIGINAL_MEDIA = {
  card: "(min-width: 64em) and (min-resolution: 2dppx)",
  wide: "(min-width: 80rem), (min-resolution: 2dppx)",
  narrow: null,
} as const;
const HOME_CROPPED_MEDIA =
  "(min-width: 80rem), (min-width: 48rem) and (min-height: 987px)";

function aimedPosition({
  x,
  y,
  aspect,
}: NonNullable<MovieDetail["backdrop_aim"]>) {
  // cover scales the still until both axes fill the frame
  const scaledWidth = `max(100cqw, 100cqh * ${aspect})`;
  const scaledHeight = `max(100cqh, 100cqw / ${aspect})`;
  return [
    `clamp(calc(100cqw - ${scaledWidth}), calc(50cqw - ${x} * ${scaledWidth}), 0px)`,
    `clamp(calc(100cqh - ${scaledHeight}), calc(100cqh / 3 - ${y} * ${scaledHeight}), 0px)`,
  ].join(" ");
}

export function HeroArtwork({
  path,
  contained,
  aim,
  focusPoint,
  mirrored = false,
  sources,
  reveal,
  keepPrevious,
  onShow,
  onError,
}: {
  path: string;
  contained: boolean;
  aim?: MovieDetail["backdrop_aim"];
  focusPoint?: FeaturedMovie["focus_point"];
  mirrored?: boolean;
  /** the large card's or the film page's rule for the image's sources; left out, Home's hero's */
  sources?: keyof typeof ORIGINAL_MEDIA;
  reveal?: PictureReveal;
  keepPrevious?: boolean;
  onShow?: (fading: boolean) => void;
  onError: (keptPrevious: boolean) => void;
}) {
  const aimed = !contained && aim;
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
    <TmdbPicture
      src={w1280}
      srcSet={sources ? undefined : `${w1280} 1280w, ${original} 2560w`}
      sizes={sources ? undefined : "(min-width: 48rem) 1280px, 64px"}
      sources={
        originalMedia ? [{ media: originalMedia, srcSet: original }] : []
      }
      alt=""
      reveal={reveal}
      keepPrevious={keepPrevious}
      boxProps={{
        position: "absolute",
        inset: 0,
        bg: sources === "card" ? "layer-01" : "background",
        css: aimed || keepPrevious ? { containerType: "size" } : undefined,
      }}
      imageProps={{
        objectFit: contained ? "contain" : "cover",
        objectPosition: aimed
          ? aimedPosition(aimed)
          : contained
            ? "center"
            : `${flipped ? 100 - x : x}% ${focusPoint?.y ?? 28}%`,
        transform: flipped ? "scaleX(-1)" : undefined,
      }}
      onShow={onShow}
      onError={onError}
    />
  );
}
