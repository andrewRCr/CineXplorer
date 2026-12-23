import { useCallback, useId, useRef, type ReactNode } from "react";
import {
  Box,
  Heading,
  HStack,
  IconButton,
  useBreakpointValue,
} from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import {
  rowArrowPlace,
  rowArrowProps,
} from "@/components/movie/sections/rowArrowProps";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import {
  isWholeRowItemVisible,
  useRowItemFocus,
} from "@/components/movie/sections/useRowItemFocus";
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
    (width: number) => peopleRowLayout(width - gap, desktop),
    [desktop, gap],
  );
  const { ref, atStart, atEnd, previous, next, reveal } = usePosterScroll(
    layout,
    { keepsFocusInView: true },
  );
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
  const arrowFocus = useRowItemFocus(list, personLink);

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
            <Box
              {...rowArrowPlace(atStart)}
              top={arrowTop}
              insetInlineStart="2"
            >
              <IconButton
                aria-label={`Previous ${label}`}
                {...rowArrowProps(atStart)}
                {...arrowFocus}
                onClick={previous}
              >
                <LuChevronLeft />
              </IconButton>
            </Box>
            <Box {...rowArrowPlace(atEnd)} top={arrowTop} insetInlineEnd="2">
              <IconButton
                aria-label={`Next ${label}`}
                {...rowArrowProps(atEnd)}
                {...arrowFocus}
                onClick={next}
              >
                <LuChevronRight />
              </IconButton>
            </Box>
          </>
        )}
        <Box
          as="ul"
          role="list"
          aria-labelledby={headingId}
          // Firefox makes a scrolling list a Tab stop, and each person in this one already is
          tabIndex={-1}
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
          {people.map((person, index) => (
            <Box
              as="li"
              key={person.id}
              w="var(--poster-card-width, 100%)"
              flexShrink={0}
              scrollSnapAlign="start"
              onFocus={({ currentTarget, target }) => {
                const row = list.current;
                if (
                  row &&
                  // a press on someone at the row's edge would move them from under the pointer
                  target.matches(":focus-visible") &&
                  !isWholeRowItemVisible(
                    currentTarget,
                    row.getBoundingClientRect(),
                  )
                ) {
                  reveal(index, () => document.activeElement === target);
                }
              }}
            >
              <PersonCard person={person} detail={person.detail} />
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
