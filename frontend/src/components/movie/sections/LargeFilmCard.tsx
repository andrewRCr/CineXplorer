import { Flex, Heading, Link, Text } from "@chakra-ui/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router";
import type { MovieListItem } from "@/types/movie";
import { filmOpeningClick } from "@/components/navigation/filmOpeningNote";
import { homeFilmPath } from "@/utilities/filmLinks";
import { genreOptions } from "@/constants/browseOptions";
import { HeroArtwork } from "@/components/movie/HeroArtwork";

const widePanelWidth = "500px";

function titleLineWidths(heading: HTMLHeadingElement) {
  const range = document.createRange();
  range.selectNodeContents(heading);
  const rects = Array.from(range.getClientRects?.() ?? []).sort(
    (a, b) => a.top - b.top,
  );
  const halfLine = Number.parseFloat(getComputedStyle(heading).lineHeight) / 2;
  const lines: { top: number; left: number; right: number }[] = [];

  // group text fragments on the same line, including mixed-direction titles
  for (const { top, left, right } of rects) {
    const line = lines.at(-1);
    if (line && top - line.top < halfLine) {
      line.left = Math.min(line.left, left);
      line.right = Math.max(line.right, right);
    } else {
      lines.push({ top, left, right });
    }
  }
  return lines.map(({ left, right }) => right - left);
}

export function LargeFilmCard({
  film,
  artworkPath,
  onArtworkError,
}: {
  film: MovieListItem;
  artworkPath: string | null;
  onArtworkError: () => void;
}) {
  const label = film.user_movie_data?.user_next_up
    ? "Next up"
    : "Latest addition";
  const baseFacts = [
    film.release_date?.slice(0, 4),
    film.runtime ? `${film.runtime} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const [firstGenre, secondGenre] = (film.genre_ids ?? []).flatMap((id) => {
    const genre = genreOptions.find(({ value }) => value === String(id));
    return genre ? [genre.label] : [];
  });
  const [facts, setFacts] = useState(baseFacts);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const panel = panelRef.current;
    const tag = labelRef.current;
    const heading = titleRef.current;
    if (!card || !panel || !tag || !heading) return;

    const probe = document.createElement("span");
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    probe.style.whiteSpace = "nowrap";
    const textWidth = (text: string) => {
      probe.textContent = text;
      return probe.getBoundingClientRect().width;
    };

    const measure = () => {
      const style = getComputedStyle(panel);
      const maxWidth = Number.parseFloat(style.maxWidth);
      const padding =
        (Number.parseFloat(style.paddingLeft) || 0) +
        (Number.parseFloat(style.paddingRight) || 0);

      // measure the facts in the same type style as the label
      tag.append(probe);
      try {
        if (maxWidth > 0) {
          panel.style.removeProperty("--film-panel-width");
          const lines = titleLineWidths(heading);
          const width = Math.ceil(
            Math.max(...lines, textWidth(label), textWidth(baseFacts)) +
              padding,
          );
          if (width < maxWidth) {
            panel.style.setProperty("--film-panel-width", `${width}px`);
            if (titleLineWidths(heading).length > lines.length) {
              panel.style.removeProperty("--film-panel-width");
            }
          }
        }

        const available = panel.getBoundingClientRect().width - padding;
        let fitted = baseFacts;
        for (const genre of [firstGenre, secondGenre]) {
          if (!genre) break;
          const candidate = fitted ? `${fitted} · ${genre}` : genre;
          if (textWidth(candidate) > available) break;
          fitted = candidate;
        }
        setFacts(fitted);
      } finally {
        probe.remove();
      }
    };

    measure();
    // the wide layout changes the card's height and the panel's rules even where the card keeps its width
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    // a reader's own text spacing can leave the card as it is, but makes the title's lines taller
    observer.observe(heading);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [baseFacts, film.title, firstGenre, label, secondGenre]);

  return (
    <Link
      asChild
      color="foreground"
      display="flex"
      flexDirection="column"
      alignItems="flex-start"
      justifyContent="flex-end"
      position="relative"
      textDecoration="none"
      bg="layer-01"
      borderRadius="lg"
      overflow="hidden"
      // a title at its line limit fits, and a reader's own line spacing makes the card taller
      minH={{ base: "max(260px, 16.25rem)", lg: "max(320px, 20rem)" }}
      _hover={{ textDecoration: "none" }}
    >
      <RouterLink
        ref={cardRef}
        to={homeFilmPath(film.tmdb_id)}
        onClick={filmOpeningClick(film)}
      >
        {artworkPath && (
          <HeroArtwork
            key={artworkPath}
            path={artworkPath}
            sources="card"
            contained={false}
            aim={film.backdrop_aim}
            onError={onArtworkError}
          />
        )}
        <Flex
          ref={panelRef}
          position="relative"
          mb={{ lg: "24px" }}
          w={{ base: "100%", lg: `var(--film-panel-width, ${widePanelWidth})` }}
          maxW={{ lg: widePanelWidth }}
          bg="background/90"
          direction="column"
          gap={1}
          py={{ base: 3, lg: 4 }}
          px={{ base: 4, lg: 6 }}
        >
          {/* plain boxes, since a reader's own spacing adds room under a paragraph, which the title would give up */}
          <Text
            as="div"
            ref={labelRef}
            color="on-muted"
            textStyle="sm"
            flexShrink={0}
          >
            {label}
          </Text>
          <Heading
            as="h3"
            ref={titleRef}
            color="foreground"
            size={{ base: "2xl", lg: "3xl" }}
            lineHeight={{ base: "1.75rem", lg: "2.375rem" }}
            overflowWrap="anywhere"
            lineClamp={{ base: facts ? 6 : 7, lg: facts ? 5 : 6 }}
            // lineClamp sets plain wrapping at each width it is given for, so the balance is set again at each
            textWrap={{ base: "balance", lg: "balance" }}
          >
            {film.title}
          </Heading>
          {facts && (
            <Text
              as="div"
              color="on-muted"
              textStyle="sm"
              whiteSpace="nowrap"
              flexShrink={0}
            >
              {facts}
            </Text>
          )}
        </Flex>
      </RouterLink>
    </Link>
  );
}
