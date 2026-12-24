import { Box, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { ReactNode, RefObject } from "react";
import { useRowArrowFocus } from "@/hooks/movie/useRowArrowFocus";
import { rowArrowPlace, rowArrowProps } from "./rowArrowProps";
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
          <Box {...rowArrowPlace(atStart)} insetInlineStart={2}>
            <IconButton
              aria-label="Previous films"
              {...rowArrowProps(atStart)}
              {...arrowFocus.previous}
              onClick={previous}
            >
              <LuChevronLeft />
            </IconButton>
          </Box>
          <Box {...rowArrowPlace(atEnd)} insetInlineEnd={2}>
            <IconButton
              aria-label="Next films"
              {...rowArrowProps(atEnd)}
              {...arrowFocus.next}
              onClick={next}
            >
              <LuChevronRight />
            </IconButton>
          </Box>
        </>
      )}
      {children}
    </Box>
  );
}
