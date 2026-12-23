import { useLayoutEffect, useRef, useState, type Ref } from "react";
import { useSearchParams } from "react-router";
import {
  Box,
  Container,
  Grid,
  Image,
  Stack,
  useBreakpointValue,
} from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import {
  keepFocusInView,
  keepPageFocusInView,
} from "@/components/core/keepFocusInView";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { FilmLog } from "@/components/movie/tracking/FilmLog";
import { FilmPanel } from "@/components/movie/tracking/FilmPanel";
import { BackToCollectionLink } from "@/components/navigation";
import { BackStepPlace } from "@/components/navigation/useBackStepLink";
import { clearOfTheBar, ringRoom } from "@/theme/scroll-margin";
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

interface FilmDetailProps {
  movie: MovieDetail;
  backLinkRef?: Ref<HTMLAnchorElement>;
}

export function FilmDetail({ movie, backLinkRef }: FilmDetailProps) {
  const page = useRef<HTMLDivElement>(null);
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
  const [failedPoster, setFailedPoster] = useState<string | null>(null);
  const stillPath =
    movie.backdrop_path === failedStill ? null : movie.backdrop_path;
  const posterPath =
    movie.poster_path === failedPoster ? null : movie.poster_path;
  const posterSrc = `https://image.tmdb.org/t/p/w342${posterPath}`;
  const posterName = `Poster for ${movie.title}`;
  const overlap = stillPath ? posterOverlap : 0;
  const credits = filmCredits(movie.cast, movie.crew);
  const { cast, crew, directors, writers, stars } = credits;
  const merged = directorsAndWritersMatch(credits);

  // text of spaces alone shows nothing, so it takes no row
  const tagline = movie.tagline?.trim() || null;
  const overview = movie.overview?.trim() || null;
  const hasOverview = Boolean(tagline || overview);
  const titleRow = stillPath ? 1 : 2;
  const overviewRow = titleRow + 1;
  const controlsRow = overviewRow + Number(hasOverview);
  const leftColumnRows = `${titleRow} / -1`;
  const belowPoster = `calc(${posterWidth * 1.5 - overlap}px + {spacing.${columnGap}})`;
  const columns = `${posterWidth}px minmax(0, 1fr)`;
  // the last track absorbs the height of the spanning left column without stretching the auto rows
  const rows = `repeat(${desktop ? overviewRow : controlsRow}, auto) 1fr`;

  return (
    <Box
      ref={page}
      w="full"
      flex="1"
      position="relative"
      isolation="isolate"
      // whatever takes focus here and is scrolled into view rests clear of the sticky bar, with its ring whole below
      css={{
        "& :is(a, button, [tabindex])": {
          scrollMarginTop: clearOfTheBar,
          scrollMarginBottom: ringRoom,
        },
      }}
    >
      {stillPath && (
        <FilmDetailStill
          path={stillPath}
          height={stillHeight}
          aim={movie.backdrop_aim}
          sources={stillSources}
          onError={() => setFailedStill(movie.backdrop_path ?? null)}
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
            gridColumn={stillPath ? undefined : "1 / -1"}
            gridRow={stillPath ? undefined : 1}
            position={stillPath ? "absolute" : undefined}
            top={stillPath ? `calc({spacing.4} - ${stillHeight})` : undefined}
            left={stillPath ? 0 : undefined}
            zIndex={stillPath ? 2 : undefined}
            my={stillPath ? undefined : 4}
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
          <Box
            gridColumn={1}
            gridRow={phone ? titleRow : leftColumnRows}
            alignSelf="start"
            w="full"
            aspectRatio="2 / 3"
            borderRadius="md"
            overflow="hidden"
            mt={overlap ? `-${overlap}px` : undefined}
            zIndex={overlap ? 1 : undefined}
          >
            {posterPath ? (
              // the larger poster from 2x exactly, where a density list would let the browser take it sooner
              <Box as="picture" display="contents">
                <source
                  media="(min-resolution: 2dppx)"
                  srcSet={`https://image.tmdb.org/t/p/w500${posterPath}`}
                />
                <Image
                  src={posterSrc}
                  alt={posterName}
                  w="full"
                  h="full"
                  objectFit="cover"
                  onError={() => setFailedPoster(movie.poster_path ?? null)}
                />
              </Box>
            ) : (
              <PosterPlaceholder w="full" h="full" aria-label={posterName} />
            )}
          </Box>
          <Stack
            gridColumn={desktop ? "2 / -1" : 2}
            gridRow={titleRow}
            gap={2}
            mb={6}
          >
            <FilmTitleBlock
              film={movie}
              wide={!phone}
              creditLine={
                <FilmCreditLine
                  directors={directors}
                  merged={merged}
                  fitNames={!phone}
                />
              }
            />
            {!phone && (
              <FilmCreditsBand
                writers={writers}
                stars={stars}
                merged={merged}
              />
            )}
          </Stack>
          {hasOverview && (
            <Box
              gridColumn={phone ? "1 / -1" : 2}
              gridRow={overviewRow}
              mb={{ base: 3, lg: 6 }}
            >
              <FilmOverview tagline={tagline} overview={overview} />
            </Box>
          )}
          <Box
            gridColumn={desktop ? 1 : phone ? "1 / -1" : 2}
            gridRow={desktop ? leftColumnRows : controlsRow}
            alignSelf={desktop ? "start" : undefined}
            justifySelf={desktop ? undefined : "center"}
            mt={desktop ? belowPoster : undefined}
            mb={desktop ? undefined : 6}
          >
            <FilmPanel
              movie={movie}
              controlsRef={controlsRef}
              returnFocus={controlsPlace}
            />
          </Box>
          <Box
            gridColumn={desktop ? 3 : phone ? "1 / -1" : 1}
            gridRow={
              desktop ? overviewRow : phone ? controlsRow + 1 : leftColumnRows
            }
            alignSelf="start"
            mt={arrangement === "tablet" ? belowPoster : undefined}
            mb={6}
          >
            <FilmFacts movie={movie} />
          </Box>
        </Grid>
      </Container>
      <Container {...pageContainerProps} pb={4}>
        <BackStepPlace value="cast">
          <PeopleRow
            title="Cast"
            label="cast"
            people={cast.map((person) => ({
              ...person,
              detail: person.character,
            }))}
            action={
              <TmdbLink
                path={`/movie/${movie.tmdb_id}/cast`}
                css={touchTarget}
                minH="6"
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
            people={crew.map((person) => ({
              ...person,
              detail: person.groups.join(", "),
            }))}
          />
        </BackStepPlace>
        <FilmLog movie={movie} fallbackFocus={controlsPlace} />
      </Container>
    </Box>
  );
}
