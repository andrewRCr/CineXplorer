import {
  Box,
  Image,
  type HTMLChakraProps,
  type ImageProps,
} from "@chakra-ui/react";
import {
  type ComponentProps,
  type ReactNode,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { pageMotion, prefersReducedMotion } from "@/theme/page-motion";

type PictureSource = Pick<
  ComponentProps<"source">,
  "media" | "srcSet" | "sizes" | "type" | "width" | "height"
>;

interface PictureRequestProps {
  src: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  /** pass an empty list to keep the picture element with only its img */
  sources?: readonly PictureSource[];
  imageProps?: Omit<
    ImageProps,
    "src" | "srcSet" | "sizes" | "alt" | "onLoad" | "onError" | "ref"
  >;
  fallback?: ReactNode;
  onShow?: () => void;
  onError?: () => void;
}

interface TmdbPictureProps extends Omit<PictureRequestProps, "src"> {
  src?: string;
  boxProps?: HTMLChakraProps<"span">;
}

// the address of each picture this tab has shown
const shownAddresses = new Set<string>();

/**
 * a picture from TMDB in a box that is there first. it fades in once it has loaded, and one this tab has already shown
 * is there at once. a picture that fails leaves the fallback, or the box alone
 */
export function TmdbPicture({ boxProps, ...picture }: TmdbPictureProps) {
  const { src, srcSet, sizes, sources, fallback } = picture;
  // a change of request gives the browser a fresh image inside the same box
  const request =
    srcSet || sources?.length
      ? JSON.stringify([src, srcSet, sizes, sources])
      : src;

  return (
    <Box
      as="span"
      display="block"
      bg="layer-02"
      overflow="hidden"
      {...boxProps}
    >
      {src ? <PictureRequest key={request} {...picture} src={src} /> : fallback}
    </Box>
  );
}

function PictureRequest({
  src,
  srcSet,
  sizes,
  alt,
  sources,
  imageProps,
  fallback,
  onShow,
  onError,
}: PictureRequestProps) {
  const responsive = Boolean(srcSet || sources?.length);
  const [visibleOnMount] = useState(
    () => !responsive && shownAddresses.has(src),
  );
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const notifyShow = useEffectEvent(() => onShow?.());
  const notifyError = useEffectEvent(() => onError?.());

  useLayoutEffect(() => {
    const image = ref.current;
    if (!image) return;

    const listeners = new AbortController();
    const { signal } = listeners;
    let shown = false;
    let fade: Animation | undefined;
    const address = () => (responsive ? image.currentSrc : src);

    const show = () => {
      if (shown) return;
      shown = true;
      const picked = address();
      if (!shownAddresses.has(picked) && !prefersReducedMotion()) {
        fade = image.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          ...pageMotion.pictureFade,
          fill: "backwards",
        });
      }
      // React writes only the styles that change, so a later render doesn't hide it again
      image.style.removeProperty("opacity");
      if (picked) shownAddresses.add(picked);
      notifyShow();
    };

    image.addEventListener("load", show, { signal });
    image.addEventListener(
      "error",
      () => {
        setFailed(true);
        notifyError();
      },
      { signal, once: true },
    );

    // check before paint, when Firefox has picked a source and cached images may already be complete
    queueMicrotask(() => {
      if (signal.aborted) return;
      if (
        shownAddresses.has(address()) ||
        (image.complete && image.naturalWidth > 0)
      ) {
        show();
      }
    });

    return () => {
      listeners.abort();
      fade?.cancel();
    };
  }, [failed, responsive, src]);

  if (failed) return fallback;
  const image = (
    <Image
      w="full"
      h="full"
      objectFit="cover"
      {...imageProps}
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      style={{ ...imageProps?.style, opacity: visibleOnMount ? undefined : 0 }}
    />
  );
  return sources ? (
    <Box as="picture" display="contents">
      {sources.map((source, index) => (
        <source key={index} {...source} />
      ))}
      {image}
    </Box>
  ) : (
    image
  );
}
