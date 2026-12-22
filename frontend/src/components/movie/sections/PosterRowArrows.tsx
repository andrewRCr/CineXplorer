import { Box, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { MouseEvent, ReactNode, RefObject } from "react";
import { useRowArrowFocus } from "@/hooks/movie/useRowArrowFocus";
import { rowArrowProps } from "./rowArrowProps";
import type { usePosterScroll } from "./usePosterScroll";

// a second click meant for an arrow that has just gone lands here for a moment, not on the film beneath
function arrowPlace(hidden: boolean) {
  return {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: "docked",
    rounded: "full",
    visibility: hidden ? "hidden" : "visible",
    transition: hidden ? "visibility 0s 0.5s" : undefined,
    // the press leaves focus where the arrow handed it
    onMouseDown: hidden
      ? (event: MouseEvent) => event.preventDefault()
      : undefined,
  } as const;
}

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
          <Box {...arrowPlace(atStart)} insetInlineStart={2}>
            <IconButton
              aria-label="Previous films"
              {...rowArrowProps(atStart)}
              {...arrowFocus.previous}
              position="static"
              transform="none"
              onClick={previous}
            >
              <LuChevronLeft />
            </IconButton>
          </Box>
          <Box {...arrowPlace(atEnd)} insetInlineEnd={2}>
            <IconButton
              aria-label="Next films"
              {...rowArrowProps(atEnd)}
              {...arrowFocus.next}
              position="static"
              transform="none"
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
