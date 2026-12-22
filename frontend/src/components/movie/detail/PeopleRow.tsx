import { useCallback, useId, useRef, type ReactNode } from "react";
import {
  Box,
  Heading,
  HStack,
  IconButton,
  useBreakpointValue,
} from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { rowArrowProps } from "@/components/movie/sections/rowArrowProps";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import { useRowArrowFocus } from "@/hooks/movie/useRowArrowFocus";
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

export function PeopleRow({ title, label, people, action }: PeopleRowProps) {
  const headingId = useId();
  const desktop =
    useBreakpointValue({ base: false, md: true }, { ssr: false }) ?? false;
  const gap = peopleRowGap(desktop);
  const inlinePadding = gap / 2;
  const layout = useCallback(
    (width: number) => peopleRowLayout(width - gap, desktop),
    [desktop, gap],
  );
  const { ref, atStart, atEnd, previous, next } = usePosterScroll(layout);
  const list = useRef<HTMLUListElement | null>(null);
  const listRef = useCallback(
    (element: HTMLUListElement) => {
      list.current = element;
      const detach = ref(element);
      return () => {
        detach?.();
        list.current = null;
      };
    },
    [ref],
  );
  const arrowFocus = useRowArrowFocus({
    desktop,
    atStart,
    atEnd,
    target: list,
  });

  if (!people.length) return null;

  return (
    <Box as="section" aria-labelledby={headingId} mb="6">
      <HStack justify="space-between" flexWrap="wrap">
        <Heading as="h2" size="md" id={headingId}>
          {title}
        </Heading>
        {action}
      </HStack>
      <Box position="relative" isolation="isolate">
        {desktop && (
          <>
            <IconButton
              aria-label={`Previous ${label}`}
              {...rowArrowProps(atStart)}
              {...arrowFocus.previous}
              top={arrowTop}
              insetInlineStart="2"
              onClick={previous}
            >
              <LuChevronLeft />
            </IconButton>
            <IconButton
              aria-label={`Next ${label}`}
              {...rowArrowProps(atEnd)}
              {...arrowFocus.next}
              top={arrowTop}
              insetInlineEnd="2"
              onClick={next}
            >
              <LuChevronRight />
            </IconButton>
          </>
        )}
        <Box
          as="ul"
          role="list"
          aria-labelledby={headingId}
          tabIndex={0}
          focusVisibleRing="outside"
          focusRingColor="ring"
          ref={listRef}
          display="flex"
          gap={`${gap}px`}
          overflowX="auto"
          scrollSnapType="x mandatory"
          scrollPaddingInline={`${inlinePadding}px`}
          scrollbarWidth="none"
          css={{ "&::-webkit-scrollbar": { display: "none" } }}
          listStyleType="none"
          m="0"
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
      </Box>
    </Box>
  );
}
