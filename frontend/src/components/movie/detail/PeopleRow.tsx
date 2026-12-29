import { useCallback, useId, type ReactNode } from "react";
import { Box, Heading, HStack, useBreakpointValue } from "@chakra-ui/react";
import { PosterRowArrows } from "@/components/movie/sections/PosterRowArrows";
import { usePosterListRef } from "@/components/movie/sections/usePosterListRef";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import type { FilmCredits } from "./filmCredits";
import { peopleRowGap, peopleRowLayout } from "./peopleRowLayout";
import { PersonCard } from "./PersonCard";

type Credit = FilmCredits["cast"][number] | FilmCredits["crew"][number];

interface PeopleRowProps {
  title: string;
  label: string;
  people: readonly (Credit & { detail: string | null })[];
  action?: ReactNode;
}

const arrowTop = "calc(48px + {spacing.2})";

/** the width an arrow takes at the row's edge, with the space it stands in from there */
const arrowRoom = "calc(48px + {spacing.2})";

function personLink(item: Element) {
  return item.querySelector<HTMLAnchorElement>("a[href]");
}

export function PeopleRow({ title, label, people, action }: PeopleRowProps) {
  const headingId = useId();
  const desktop =
    useBreakpointValue({ base: false, md: true }, { ssr: false }) ?? false;
  const gap = peopleRowGap(desktop);
  const inlinePadding = gap / 2;
  const layout = useCallback(
    (width: number) =>
      peopleRowLayout(
        width - gap,
        desktop,
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
      ),
    [desktop, gap],
  );
  const scroll = usePosterScroll(layout);
  const { listRef, attachList } = usePosterListRef(scroll.ref);
  const hasArrows = desktop && !(scroll.atStart && scroll.atEnd);

  if (!people.length) return null;

  return (
    <Box as="section" aria-labelledby={headingId} mb="6">
      <HStack justify="space-between" flexWrap="wrap">
        <Heading as="h2" size="md" id={headingId}>
          {title}
        </Heading>
        {action}
      </HStack>
      <PosterRowArrows
        desktop={desktop}
        scroll={scroll}
        listRef={listRef}
        label={label}
        arrowTop={arrowTop}
        findLink={personLink}
      >
        <Box
          as="ul"
          role="list"
          aria-labelledby={headingId}
          // Firefox makes a scrolling list a Tab stop, and each person in this one already is
          tabIndex={-1}
          ref={attachList}
          display="flex"
          gap={`${gap}px`}
          overflowX="auto"
          scrollSnapType="x mandatory"
          scrollPaddingInline={`${inlinePadding}px`}
          scrollbarWidth="none"
          css={{ "&::-webkit-scrollbar": { display: "none" } }}
          listStyleType="none"
          my="0"
          // the arrows stand beside the portraits, and a row with room for everyone has none
          mx={hasArrows ? arrowRoom : "0"}
          py="2"
          px={`${inlinePadding}px`}
        >
          {people.map((person) => (
            <Box
              as="li"
              key={person.id}
              w="var(--poster-card-width, 100%)"
              flexShrink={0}
              scrollSnapAlign="start"
            >
              <PersonCard person={person} detail={person.detail} />
            </Box>
          ))}
        </Box>
      </PosterRowArrows>
    </Box>
  );
}
