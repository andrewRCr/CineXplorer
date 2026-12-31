import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { useSearchParams } from "react-router";
import {
  Box,
  Center,
  Container,
  Grid,
  Spinner,
  Stack,
  useBreakpointValue,
  type BoxProps,
} from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import {
  keepFocusInView,
  keepPageFocusInView,
} from "@/components/core/keepFocusInView";
import {
  fadePagePart,
  useFadeAfterWait,
  useOpensPage,
  usePageFadeParts,
} from "@/components/layout/usePageFade";
import { usePageWait } from "@/components/layout/usePageWait";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { useShell } from "@/components/layout/shell/useShell";
import { hasShownPicture } from "@/components/movie/shownPictures";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import { FilmLog } from "@/components/movie/tracking/FilmLog";
import { FilmPanel } from "@/components/movie/tracking/FilmPanel";
import { BackToCollectionLink } from "@/components/navigation";
import {
  clearFilmPosterPlace,
  type FilmOpeningNote,
} from "@/components/navigation/filmOpeningNote";
import { BackStepPlace } from "@/components/navigation/useBackStepLink";
import { pageMotion, prefersReducedMotion } from "@/theme/page-motion";
import { touchTarget } from "@/theme/touch-target";
import type { MovieDetail } from "@/types/movie";
import { directorsAndWritersMatch, filmCredits } from "./filmCredits";
import { FilmCreditLine, FilmCreditsBand } from "./FilmCreditLines";
import { FilmDetailStill } from "./FilmDetailStill";
import { FilmFacts } from "./FilmFacts";
import { FilmOverview } from "./FilmOverview";
import { FilmTitleBlock } from "./FilmTitleBlock";
import { PeopleRow } from "./PeopleRow";
import { TmdbLink } from "./TmdbLink";

const arrangements = {
  phone: {
    stillHeight: "180px",
    posterWidth: 124,
    posterOverlap: 48,
    columnGap: "4",
    stillSources: "narrow",
  },
  tablet: {
    stillHeight: "260px",
    posterWidth: 180,
    posterOverlap: 108,
    columnGap: "8",
    stillSources: "wide",
  },
  desktop: {
    stillHeight: "clamp(300px, 23.4375vw, 440px)",
    posterWidth: 220,
    posterOverlap: 132,
    columnGap: "8",
    stillSources: "wide",
  },
} as const;

// too little height to show anything under the title, which wraps most on a narrow phone, and the still, which grows with
// the width
const shortWindow =
  "@media (max-height: 37em), (max-width: 24em) and (max-height: 45em), (min-aspect-ratio: 5/2)";

interface FilmDetailProps {
  filmId: number;
  note?: FilmOpeningNote;
  movie?: MovieDetail;
  fadeOnOpen: boolean;
  backLinkRef?: Ref<HTMLAnchorElement>;
}

const posterAddress = (size: "w342" | "w500", path: string) =>
  `https://image.tmdb.org/t/p/${size}${path}`;
const largePosterMedia = "(min-resolution: 2dppx)";

function travelPoster(poster: HTMLElement, from: DOMRectReadOnly) {
  if (prefersReducedMotion()) return;
  const to = poster.getBoundingClientRect();
  // add the scroll offset because this layout effect can run before the film scrolls to its top
  const y = from.top - (to.top + window.scrollY);
  const x = from.left - to.left;
  // on its way it takes no presses, which belong to the links it passes over
  const onTheWay = { transformOrigin: "top left", pointerEvents: "none" };
  return poster.animate?.(
    [
      {
        ...onTheWay,
        transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`,
      },
      { ...onTheWay, transform: "none" },
    ],
    { ...pageMotion.posterTravel, fill: "backwards" },
  );
}

export function FilmDetail({
  filmId,
  note,
  movie,
  fadeOnOpen,
  backLinkRef,
}: FilmDetailProps) {
  const page = useRef<HTMLDivElement>(null);
  const { open: openShell } = useShell();
  useOpensPage();
  const [opening] = useState(() => {
    const cardPoster = note?.poster_path
      ? posterAddress("w342", note.poster_path)
      : undefined;
    const correctedPoster =
      movie?.poster_path && movie.poster_path !== note?.poster_path;
    return {
      fade: fadeOnOpen,
      whole: movie !== undefined,
      title: movie?.title ?? note?.title,
      posterPlace: note?.posterPlace,
      posterShown: Boolean(cardPoster && hasShownPicture(cardPoster)),
      cardPoster:
        cardPoster &&
        (correctedPoster || window.matchMedia(largePosterMedia).matches)
          ? cardPoster
          : undefined,
    };
  });
  const { ref: openingRef, fade: fadeOpening } = usePageFadeParts();
  const poster = useRef<HTMLElement>(null);
  const posterRef = useCallback((box: HTMLElement | null) => {
    poster.current = box;
  }, []);
  const { ref: detailsRef, fade: fadeDetails } = usePageFadeParts();

  useLayoutEffect(() => {
    clearFilmPosterPlace(note);
  }, [note]);

  useLayoutEffect(() => {
    if (!opening.fade) return;
    const stopOpening = fadeOpening();
    const box = poster.current;
    const travel =
      box && opening.posterPlace
        ? travelPoster(box, opening.posterPlace)
        : undefined;
    if (travel) openShell();
    const posterFade =
      box && !opening.posterShown && !travel ? fadePagePart(box) : undefined;
    const stopDetails = opening.whole ? fadeDetails() : undefined;
    return () => {
      stopOpening();
      travel?.cancel();
      posterFade?.cancel();
      stopDetails?.();
    };
  }, [fadeDetails, fadeOpening, openShell, opening]);
  const controlsRef = useRef<HTMLButtonElement>(null);
  // a dialog that hands focus back to the controls finds them wherever the page has carried them meanwhile
  const controlsPlace = () => {
    const controls = controlsRef.current;
    controls?.addEventListener("focus", () => keepFocusInView(controls), {
      once: true,
    });
    return controls;
  };
  const [searchParams] = useSearchParams();
  const arrangement =
    useBreakpointValue(
      { base: "phone", md: "tablet", lg: "desktop" } as const,
      { ssr: false },
    ) ?? "phone";
  // focus in the page stays in view as a new arrangement moves it, or a control going out of reach hands it on
  const arranged = useRef(arrangement);
  useLayoutEffect(() => {
    if (arranged.current === arrangement || !page.current) return undefined;
    arranged.current = arrangement;
    return keepPageFocusInView(page.current);
  }, [arrangement]);
  const { stillHeight, posterWidth, posterOverlap, columnGap, stillSources } =
    arrangements[arrangement];
  const phone = arrangement === "phone";
  const desktop = arrangement === "desktop";
  // a failure belongs to the path that failed, so a refresh that brings another path tries it
  const [failedStill, setFailedStill] = useState<string | null>(null);
  const title = movie?.title ?? note?.title;
  const rawStill = movie ? movie.backdrop_path : note?.backdrop_path;
  const stillPath = rawStill === failedStill ? null : rawStill;
  const hasStillRoom = movie ? Boolean(stillPath) : rawStill !== null;
  const posterPath = movie ? movie.poster_path : note?.poster_path;
  const posterName = title === undefined ? "" : `Poster for ${title}`;
  const overlap = hasStillRoom ? posterOverlap : 0;
  const details = movie ? describeFilm(movie) : undefined;
  const overviewColumn = phone ? "1 / -1" : 2;
  const titleRow = hasStillRoom ? 1 : 2;
  const overviewRow = titleRow + 1;
  const controlsRow =
    overviewRow + Number(Boolean(details?.tagline || details?.overview));
  const leftColumnRows = `${titleRow} / -1`;
  const belowPoster = `calc(${posterWidth * 1.5 - overlap}px + {spacing.${columnGap}})`;
  const columns = `${posterWidth}px minmax(0, 1fr)`;
  // the last track absorbs the height of the spanning left column without stretching the auto rows
  const rows = `repeat(${desktop ? overviewRow : controlsRow}, auto) 1fr`;
  const roomBetweenBars = `100svh - var(--chakra-sizes-layout-navbar)${desktop ? "" : " - var(--chakra-sizes-layout-bottom-bar-clearance)"}`;
  const fromStillTop = {
    position: "absolute",
    top: `calc(0px - ${stillHeight})`,
    insetX: 0,
  } as const;
  const waitingPlace: BoxProps =
    title === undefined
      ? // with nothing else to show yet, the middle of the room between the bars, in front of the empty poster
        { ...fromStillTop, h: `calc(${roomBetweenBars})`, zIndex: 1 }
      : {
          gridColumn: overviewColumn,
          gridRow: overviewRow,
          pb: 4,
          // above the title instead: in what shows of the still's empty room, or beside the Back link
          css: {
            [shortWindow]: {
              pb: 0,
              gridArea: hasStillRoom ? "auto" : "1 / 1 / auto / -1",
              ...(hasStillRoom && {
                ...fromStillTop,
                h: `min(${stillHeight}, ${roomBetweenBars})`,
              }),
            },
          },
        };

  return (
    <Box
      ref={page}
      w="full"
      // a poster on its way from a row's cut-off end starts past the window's edge
      overflowX="clip"
      flex="1"
      position="relative"
      isolation="isolate"
      minH={details ? undefined : "100svh"}
    >
      {hasStillRoom && (
        <FilmDetailStill
          path={stillPath ?? undefined}
          height={stillHeight}
          aim={movie?.backdrop_aim}
          sources={stillSources}
          reveal={
            !details
              ? "held"
              : opening.fade || !opening.whole
                ? "page"
                : "immediate"
          }
          onError={(keptPrevious) => {
            if (!keptPrevious) setFailedStill(rawStill ?? null);
          }}
        />
      )}
      <Container {...pageContainerProps}>
        <Grid
          position="relative"
          templateColumns={desktop ? `${columns} ${posterWidth}px` : columns}
          templateRows={phone ? undefined : rows}
          columnGap={columnGap}
        >
          <Box
            ref={openingRef}
            gridColumn={hasStillRoom ? undefined : "1 / -1"}
            gridRow={hasStillRoom ? undefined : 1}
            position={hasStillRoom ? "absolute" : undefined}
            top={
              hasStillRoom ? `calc({spacing.4} - ${stillHeight})` : undefined
            }
            left={hasStillRoom ? 0 : undefined}
            // over the still, and over a poster that passes it on the way to its place
            zIndex={2}
            my={hasStillRoom ? undefined : 4}
            bg="background"
            w="fit-content"
            borderRadius={{ base: "full", lg: "md" }}
            // the focus ring sits outside the link, so a halo of the page's color carries it clear of the still
            css={{
              "& a:focus-visible": {
                boxShadow: "0 0 0 4px {colors.background}",
              },
            }}
          >
            <BackToCollectionLink
              searchParams={searchParams}
              mb={0}
              ref={backLinkRef}
            />
          </Box>
          {/* the larger poster from 2x exactly, where a density list would let the browser take it sooner */}
          <TmdbPicture
            src={posterPath ? posterAddress("w342", posterPath) : undefined}
            sources={
              posterPath
                ? [
                    {
                      media: largePosterMedia,
                      srcSet: posterAddress("w500", posterPath),
                    },
                  ]
                : undefined
            }
            alt={posterName}
            keepPrevious
            initialPreviousSrc={opening.cardPoster}
            boxRef={posterRef}
            boxProps={{
              gridColumn: 1,
              gridRow: phone ? titleRow : leftColumnRows,
              alignSelf: "start",
              w: "full",
              aspectRatio: "2 / 3",
              borderRadius: "md",
              mt: overlap ? `-${overlap}px` : undefined,
              zIndex: overlap ? 1 : undefined,
            }}
            fallback={
              details ? (
                // on a page that opens whole, its box brings it in: with a fade, or from a card that still had a poster
                <Box
                  ref={opening.whole ? undefined : detailsRef}
                  w="full"
                  h="full"
                >
                  <PosterPlaceholder
                    w="full"
                    h="full"
                    aria-label={posterName}
                  />
                </Box>
              ) : undefined
            }
          />
          <Stack
            gridColumn={desktop ? "2 / -1" : 2}
            gridRow={titleRow}
            gap={2}
            mb={6}
          >
            <FilmTitleBlock
              title={title}
              titleRef={opening.title === undefined ? detailsRef : openingRef}
              detailsRef={detailsRef}
              details={
                details && {
                  film: details.movie,
                  wide: !phone,
                  creditLine: (
                    <FilmCreditLine
                      directors={details.credits.directors}
                      merged={details.merged}
                      fitNames={!phone}
                    />
                  ),
                  creditsBand: !phone && (
                    <FilmCreditsBand
                      writers={details.credits.writers}
                      stars={details.credits.stars}
                      merged={details.merged}
                    />
                  ),
                }
              }
            />
          </Stack>
          {details ? (
            <>
              {(details.tagline || details.overview) && (
                <Box
                  ref={detailsRef}
                  gridColumn={overviewColumn}
                  gridRow={overviewRow}
                  mb={{ base: 3, lg: 6 }}
                >
                  <FilmOverview
                    tagline={details.tagline}
                    overview={details.overview}
                  />
                </Box>
              )}
              <Box
                ref={detailsRef}
                gridColumn={desktop ? 1 : overviewColumn}
                gridRow={desktop ? leftColumnRows : controlsRow}
                alignSelf={desktop ? "start" : undefined}
                justifySelf={desktop ? undefined : "center"}
                mt={desktop ? belowPoster : undefined}
                mb={desktop ? undefined : 6}
              >
                <FilmPanel
                  movie={details.movie}
                  controlsRef={controlsRef}
                  returnFocus={controlsPlace}
                />
              </Box>
              <Box
                ref={detailsRef}
                gridColumn={desktop ? 3 : phone ? "1 / -1" : 1}
                gridRow={
                  desktop
                    ? overviewRow
                    : phone
                      ? controlsRow + 1
                      : leftColumnRows
                }
                alignSelf="start"
                mt={arrangement === "tablet" ? belowPoster : undefined}
                mb={6}
              >
                <FilmFacts movie={details.movie} />
              </Box>
            </>
          ) : (
            <FilmWaiting place={waitingPlace} fadeDetails={fadeDetails} />
          )}
        </Grid>
      </Container>
      {details && (
        <Container {...pageContainerProps} ref={detailsRef} pb={4}>
          <BackStepPlace value="cast">
            <PeopleRow
              title="Cast"
              label="cast"
              people={details.credits.cast.map((person) => ({
                ...person,
                detail: person.character,
              }))}
              action={
                <TmdbLink
                  path={`/movie/${filmId}/cast`}
                  css={touchTarget}
                  minH="max({sizes.6}, 24px)"
                >
                  Full cast and crew
                </TmdbLink>
              }
            />
          </BackStepPlace>
          <BackStepPlace value="crew">
            <PeopleRow
              title="Crew"
              label="crew"
              people={details.credits.crew.map((person) => ({
                ...person,
                detail: person.groups.join(", "),
              }))}
            />
          </BackStepPlace>
          <FilmLog movie={details.movie} fallbackFocus={controlsPlace} />
        </Container>
      )}
    </Box>
  );
}

// text of spaces alone shows nothing, so it takes no row
function describeFilm(movie: MovieDetail) {
  const credits = filmCredits(movie.cast, movie.crew);
  return {
    movie,
    credits,
    merged: directorsAndWritersMatch(credits),
    tagline: movie.tagline?.trim() || null,
    overview: movie.overview?.trim() || null,
  };
}

function FilmWaiting({
  place,
  fadeDetails,
}: {
  place: BoxProps;
  fadeDetails: () => void;
}) {
  const fallbackFade = useFadeAfterWait();
  const fade = useCallback(
    (path: string) => {
      fadeDetails();
      // the wrapper handles an error or an empty result once the film frame leaves
      fallbackFade?.(path);
    },
    [fadeDetails, fallbackFade],
  );
  const visibility = usePageWait("Loading film", fade);
  const spinner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (visibility !== "fade" || !spinner.current) return;
    const animation = fadePagePart(spinner.current);
    return () => animation?.cancel();
  }, [visibility]);

  if (visibility === "hidden") return null;
  return (
    <Center ref={spinner} {...place}>
      {/* over the still's room, dark in a light palette too, the page's color keeps it in sight. it takes no room itself. */}
      <Center bg="background" borderRadius="full" p="2" m="-2">
        <Spinner size="xl" color="tertiary" />
      </Center>
    </Center>
  );
}
