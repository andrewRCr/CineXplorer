import { Box, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { ReactNode, RefObject } from "react";
import { useRowArrowFocus } from "@/hooks/movie/useRowArrowFocus";
import { rowArrowProps } from "./rowArrowProps";
import type { usePosterScroll } from "./usePosterScroll";

export function PosterRowArrows({
  desktop,
  scroll: { atStart, atEnd, previous, next },
  listRef,
  children,
}: {
  desktop: boolean;
  scroll: Pick<
    ReturnType<typeof usePosterScroll>,
    "atStart" | "atEnd" | "previous" | "next"
  >;
  listRef: RefObject<HTMLUListElement | null>;
  children: ReactNode;
}) {
  const arrowFocus = useRowArrowFocus({
    desktop,
    atStart,
    atEnd,
    target: listRef,
  });
  return (
    <Box position="relative" isolation="isolate">
      {desktop && (
        <>
          <IconButton
            aria-label="Previous films"
            {...rowArrowProps(atStart)}
            {...arrowFocus.previous}
            insetInlineStart={2}
            onClick={previous}
          >
            <LuChevronLeft />
          </IconButton>
          <IconButton
            aria-label="Next films"
            {...rowArrowProps(atEnd)}
            {...arrowFocus.next}
            insetInlineEnd={2}
            onClick={next}
          >
            <LuChevronRight />
          </IconButton>
        </>
      )}
      {children}
    </Box>
  );
}
