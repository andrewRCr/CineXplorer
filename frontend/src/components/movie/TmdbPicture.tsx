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
import {
  hasShownPicture,
  isFirstShowing,
  rememberShownPicture,
  startFirstFade,
} from "./shownPictures";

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
  onShow?: (fading: boolean) => void;
  onError?: (keptPrevious: boolean) => void;
}

interface TmdbPictureProps extends Omit<PictureRequestProps, "src"> {
  src?: string;
  boxProps?: HTMLChakraProps<"span">;
  boxRef?: RefCallback<HTMLElement>;
  /** leaves the shown picture in place until a replacement covers it */
  keepPrevious?: boolean;
  /** a previously shown single source to start with when opening on a replacement */
  initialPreviousSrc?: string;
}

/**
 * a picture from TMDB in a box that is there first. it fades in once it has loaded, and one this tab has already shown
 * is there at once. a picture that fails leaves the fallback, or the box alone.
 */
export function TmdbPicture({
  boxProps,
  boxRef,
  src,
  keepPrevious,
  initialPreviousSrc,
  ...picture
}: TmdbPictureProps) {
  return (
    <Box
      as="span"
      ref={boxRef}
      display="block"
      bg="layer-02"
      overflow="hidden"
      position={keepPrevious ? "relative" : undefined}
      {...boxProps}
    >
      {src ? (
        <PictureRequests
          picture={{ ...picture, src }}
          keepPrevious={keepPrevious}
          initialPreviousSrc={initialPreviousSrc}
        />
      ) : (
        picture.fallback
      )}
    </Box>
  );
}

function PictureRequests({
  picture,
  keepPrevious,
  initialPreviousSrc,
}: {
  picture: PictureRequestProps;
  keepPrevious?: boolean;
  initialPreviousSrc?: string;
}) {
  const { src, srcSet, sizes, sources, alt } = picture;
  // a change of request gives the browser a fresh image inside the same box
  const request =
    srcSet || sources?.length
      ? JSON.stringify([src, srcSet, sizes, sources])
      : src;
  const [covered, setCovered] = useState<
    | {
        request: string;
        picture: PictureRequestProps;
      }
    | undefined
  >(() =>
    keepPrevious && initialPreviousSrc && hasShownPicture(initialPreviousSrc)
      ? {
          request: initialPreviousSrc,
          picture: { src: initialPreviousSrc, alt },
        }
      : undefined,
  );
  // the same address can get a new crop before it becomes the picture underneath
  if (covered?.request === request && covered.picture !== picture) {
    setCovered({ request, picture });
  }
  const previous =
    keepPrevious && covered?.request !== request ? covered : undefined;
  const [failedRequest, setFailedRequest] = useState<string>();
  if (failedRequest !== undefined && failedRequest !== request) {
    setFailedRequest(undefined);
  }
  // the responsive request names the picture while its smaller copy is underneath
  const namesReplacement = previous?.request === src;
  return (
    <>
      {previous && (
        <PictureRequest
          key={previous.request}
          {...previous.picture}
          alt={namesReplacement && failedRequest !== request ? "" : alt}
          onShow={undefined}
          onError={namesReplacement ? () => setCovered(undefined) : undefined}
        />
      )}
      <PictureRequest
        key={request}
        {...picture}
        overPrevious={Boolean(previous)}
        hideFromAT={Boolean(previous) && !namesReplacement}
        fallback={previous ? undefined : picture.fallback}
        onCover={
          keepPrevious ? () => setCovered({ request, picture }) : undefined
        }
        onError={() => {
          if (namesReplacement) setFailedRequest(request);
          if (!previous && keepPrevious) setCovered(undefined);
          picture.onError?.(Boolean(previous));
        }}
      />
    </>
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
  overPrevious,
  hideFromAT,
  onCover,
}: Omit<PictureRequestProps, "onError"> & {
  overPrevious?: boolean;
  hideFromAT?: boolean;
  onCover?: () => void;
  onError?: () => void;
}) {
  const responsive = Boolean(srcSet || sources?.length);
  const [visibleOnMount] = useState(
    () => reveal === undefined && !responsive && hasShownPicture(src),
  );
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const revealLoaded = useRef<() => void>(null);
  const readReveal = useEffectEvent(() => reveal);
  const isReplacing = useEffectEvent(() => overPrevious);
  const notifyShow = useEffectEvent((fading: boolean) => onShow?.(fading));
  const notifyCover = useEffectEvent(() => onCover?.());
  const notifyError = useEffectEvent(() => onError?.());

  useLayoutEffect(() => {
    const image = ref.current;
    if (!image) return;

    const listeners = new AbortController();
    const { signal } = listeners;
    let loaded = false;
    let shown = false;
    let fade: Animation | undefined;
    let endFirstFade: (() => void) | undefined;
    const address = () => (responsive ? image.currentSrc : src);

    const show = (withPage: boolean) => {
      const mode = readReveal();
      if (!loaded || shown || mode === "held") return;
      shown = true;
      const picked = address();
      const replacing = isReplacing();
      if (!prefersReducedMotion()) {
        if (!replacing && withPage && mode === "page") {
          fade = image.animate?.([{ opacity: 0 }, {}], pageMotion.pageFade);
        } else if (
          (replacing || !(withPage && mode === "immediate")) &&
          isFirstShowing(picked)
        ) {
          fade = image.animate?.([{ opacity: 0 }, { opacity: 1 }], {
            ...pageMotion.pictureFade,
            fill: "backwards",
          });
          if (fade) {
            endFirstFade = startFirstFade(picked);
            fade.addEventListener("finish", endFirstFade, { once: true });
          }
        }
      }
      // React writes only the styles that change, so a later render doesn't hide it again
      image.style.removeProperty("opacity");
      if (picked) rememberShownPicture(picked);
      notifyShow(Boolean(fade));
      if (replacing && fade) {
        fade.addEventListener("finish", () => notifyCover(), {
          signal,
          once: true,
        });
      } else {
        notifyCover();
      }
    };

    // one shown before can go in its box at once. over another picture it waits until the browser has it again.
    const isReady = () =>
      (!isReplacing() && hasShownPicture(address())) ||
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
        // a window that changes can have the browser pick another size of what is on screen
        if (shown && address()) rememberShownPicture(address());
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
      endFirstFade?.();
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
      position={overPrevious ? "absolute" : imageProps?.position}
      inset={overPrevious ? 0 : imageProps?.inset}
      aria-hidden={hideFromAT || imageProps?.["aria-hidden"]}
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
