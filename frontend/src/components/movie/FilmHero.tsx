import { useRef, useState, type ReactNode } from "react";
import { Box, Container, Theme, useMediaQuery } from "@chakra-ui/react";
import type { FeaturedMovie } from "@/services/movieService";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { pageMotion } from "@/theme/page-motion";
import { HeroArtwork } from "./HeroArtwork";
import { HeroCredit } from "./HeroCredit";

type HeroFilm = Pick<
  FeaturedMovie,
  "tmdb_id" | "title" | "release_date" | "backdrop_path" | "tagline"
>;

const panelPadding = "24px";
// the page content stops widening at 1440px with a 32px inset, so below a 1456px hero the panel's padding would
// leave less than 16px of image at the window's edge; the panel runs flush there instead (clipped by the hero)
const flushBelow = "@container hero (min-width: 1456px)";

/** a hard-edged panel behind text, flush to the hero's edge on its outer side where only a sliver would remain */
function textPanel(outer: "left" | "right") {
  return {
    position: "relative",
    isolation: "isolate",
    _before: {
      content: '""',
      position: "absolute",
      inset: `-${panelPadding}`,
      [outer]: "-100vw",
      zIndex: -1,
      pointerEvents: "none",
      bg: "background/90",
      [flushBelow]: { [outer]: `-${panelPadding}` },
    },
  } as const;
}

/** film presentation independent of its query, with content slots shared by both arrangements */
export function FilmHero({
  film,
  focusPoint,
  mirrored,
  directors = [],
  creditHref,
  heading,
  description,
  actions,
}: {
  film?: HeroFilm;
  focusPoint?: FeaturedMovie["focus_point"];
  mirrored?: boolean;
  directors?: readonly string[];
  creditHref?: string;
  heading: ReactNode;
  description?: ReactNode;
  actions: ReactNode;
}) {
  // match Chakra's lg/md boundaries and resolve the actual browser viewport on the first render
  const [desktop = false, portrait = false, tablet = false] = useMediaQuery(
    ["(min-width: 64rem)", "(orientation: portrait)", "(min-width: 48rem)"],
    { ssr: false },
  );
  const stacked = !desktop && portrait;
  const creditRef = useRef<HTMLDivElement>(null);
  const [failedFilm, setFailedFilm] = useState<number | null>(null);
  const [shownPicture, setShownPicture] = useState<string>();
  const backdrop =
    film && failedFilm !== film.tmdb_id ? film.backdrop_path : null;
  const pictureKey =
    film && backdrop ? `${film.tmdb_id}:${backdrop}` : undefined;
  const artwork = backdrop ? (
    <HeroArtwork
      key={pictureKey}
      path={backdrop}
      contained={stacked}
      focusPoint={focusPoint}
      mirrored={mirrored}
      onShow={(fading) => {
        const credit = creditRef.current;
        if (!credit) return;
        if (fading) {
          credit.animate?.([{ opacity: 0 }, { opacity: 1 }], {
            ...pageMotion.pictureFade,
            fill: "backwards",
          });
        }
        // reveal in the picture's own frame, without waiting for a React render
        credit.style.removeProperty("visibility");
        // a window that changes shape draws the credit again beside a still that has already shown
        setShownPicture(pictureKey);
      }}
      onError={() => {
        if (film) setFailedFilm(film.tmdb_id);
      }}
    />
  ) : null;
  const credit =
    film && backdrop ? (
      <Box
        key={pictureKey}
        ref={creditRef}
        style={{
          visibility: shownPicture === pictureKey ? undefined : "hidden",
        }}
        css={stacked ? undefined : textPanel("right")}
      >
        <HeroCredit
          film={film}
          directors={directors}
          href={creditHref}
          showTagline={desktop || (stacked && tablet)}
        />
      </Box>
    ) : null;
  const pitch = (
    <>
      {heading}
      {!stacked && description}
      {actions}
    </>
  );

  if (stacked)
    return (
      <Box data-hero-presentation="stacked" bg="background" color="foreground">
        <Theme
          appearance="dark"
          bg="background"
          position="relative"
          aspectRatio="16 / 9"
          w="100%"
        >
          {artwork}
        </Theme>
        <Container
          {...pageContainerProps}
          minH={tablet ? "8rem" : "7rem"}
          pt={3}
        >
          {credit}
        </Container>
        <Container {...pageContainerProps} pb={8}>
          {pitch}
        </Container>
      </Box>
    );

  const creditColumn = (
    <Box justifySelf="end" textAlign="right" maxW={desktop ? "100%" : "600px"}>
      {credit}
    </Box>
  );
  return (
    <Theme
      appearance="dark"
      data-hero-presentation="full"
      position="relative"
      display="grid"
      // larger text can need more, and then it grows
      minH={`max(73svh, ${desktop ? "480px" : "560px"})`}
      bg="background"
      color="foreground"
      overflow="hidden"
      css={{ containerType: "inline-size", containerName: "hero" }}
    >
      {artwork}
      <Box
        position="absolute"
        inset={0}
        pointerEvents="none"
        css={{
          backgroundImage:
            "linear-gradient(to top, {colors.background/85}, {colors.background/40} 18%, transparent 40%)",
        }}
      />
      <Container
        {...pageContainerProps}
        position="relative"
        display="grid"
        gridTemplateColumns={
          desktop ? "minmax(0, 600px) minmax(0, 420px)" : "minmax(0, 1fr)"
        }
        gridTemplateRows={desktop ? "auto" : "128px auto"}
        alignContent="end"
        alignItems={desktop ? "end" : "start"}
        justifyContent="space-between"
        gap={desktop ? 8 : 4}
        pt={6}
        pb={desktop ? "80px" : 10}
      >
        {!desktop && creditColumn}
        <Box justifySelf="start" maxW="100%" css={textPanel("left")}>
          {pitch}
        </Box>
        {desktop && creditColumn}
      </Container>
    </Theme>
  );
}
