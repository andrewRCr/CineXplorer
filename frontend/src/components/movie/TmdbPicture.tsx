import {
  Box,
  Image,
  type HTMLChakraProps,
  type ImageProps,
} from "@chakra-ui/react";
import {
  type ComponentProps,
  type ReactNode,
  type RefCallback,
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

export type PictureReveal = "held" | "page" | "immediate";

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
  /** a held picture can download but shows only once its owner is ready */
  reveal?: PictureReveal;
  onShow?: () => void;
  onError?: () => void;
}

interface TmdbPictureProps extends Omit<PictureRequestProps, "src"> {
  src?: string;
  boxProps?: HTMLChakraProps<"span">;
  boxRef?: RefCallback<HTMLElement>;
}

// the address of each picture this tab has shown
const shownAddresses = new Set<string>();

/**
 * a picture from TMDB in a box that is there first. it fades in once it has loaded, and one this tab has already shown
 * is there at once. a picture that fails leaves the fallback, or the box alone
 */
export function TmdbPicture({
  boxProps,
  boxRef,
  ...picture
}: TmdbPictureProps) {
  const { src, srcSet, sizes, sources, fallback } = picture;
  // a change of request gives the browser a fresh image inside the same box
  const request =
    srcSet || sources?.length
      ? JSON.stringify([src, srcSet, sizes, sources])
      : src;

  return (
    <Box
      as="span"
      ref={boxRef}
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
  reveal,
  onShow,
  onError,
}: PictureRequestProps) {
  const responsive = Boolean(srcSet || sources?.length);
  const [visibleOnMount] = useState(
    () => reveal === undefined && !responsive && shownAddresses.has(src),
  );
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const revealLoaded = useRef<() => void>(null);
  const readReveal = useEffectEvent(() => reveal);
  const notifyShow = useEffectEvent(() => onShow?.());
  const notifyError = useEffectEvent(() => onError?.());

  useLayoutEffect(() => {
    const image = ref.current;
    if (!image) return;

    const listeners = new AbortController();
    const { signal } = listeners;
    let loaded = false;
    let shown = false;
    let fade: Animation | undefined;
    const address = () => (responsive ? image.currentSrc : src);

    const show = (withPage: boolean) => {
      const mode = readReveal();
      if (!loaded || shown || mode === "held") return;
      shown = true;
      const picked = address();
      if (!prefersReducedMotion()) {
        if (withPage && mode === "page") {
          fade = image.animate?.([{ opacity: 0 }, {}], pageMotion.pageFade);
        } else if (
          !(withPage && mode === "immediate") &&
          !shownAddresses.has(picked)
        ) {
          fade = image.animate?.([{ opacity: 0 }, { opacity: 1 }], {
            ...pageMotion.pictureFade,
            fill: "backwards",
          });
        }
      }
      // React writes only the styles that change, so a later render doesn't hide it again
      image.style.removeProperty("opacity");
      if (picked) shownAddresses.add(picked);
      notifyShow();
    };

    const isReady = () =>
      shownAddresses.has(address()) ||
      (image.complete && image.naturalWidth > 0);
    const revealWithPage = () => {
      loaded ||= isReady();
      show(true);
    };
    revealLoaded.current = revealWithPage;
    image.addEventListener(
      "load",
      () => {
        loaded = true;
        show(false);
      },
      { signal },
    );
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
      if (!signal.aborted) revealWithPage();
    });

    return () => {
      listeners.abort();
      revealLoaded.current = null;
      fade?.cancel();
    };
  }, [failed, responsive, src]);

  useLayoutEffect(() => {
    if (reveal !== undefined && reveal !== "held") revealLoaded.current?.();
  }, [reveal]);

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
