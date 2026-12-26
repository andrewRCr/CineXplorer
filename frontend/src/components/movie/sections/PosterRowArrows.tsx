import { Box, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { ReactNode, RefObject } from "react";
import { useRowItemFocus } from "./useRowItemFocus";
import { rowArrowPlace, rowArrowProps } from "./rowArrowProps";
import type { usePosterScroll } from "./usePosterScroll";

function posterLink(item: Element) {
  return item.querySelector<HTMLAnchorElement>("a[data-card-title]");
}

export function PosterRowArrows({
  desktop,
  scroll: { atStart, atEnd, previous, next, reveal },
  listRef,
  children,
  label = "films",
  arrowTop = "50%",
  findLink = posterLink,
}: {
  desktop: boolean;
  scroll: Pick<
    ReturnType<typeof usePosterScroll>,
    "atStart" | "atEnd" | "previous" | "next" | "reveal"
  >;
  listRef: RefObject<HTMLUListElement | null>;
  children: ReactNode;
  label?: string;
  arrowTop?: string;
  findLink?: (item: Element) => HTMLAnchorElement | null;
}) {
  const { rememberActivation, ...arrowFocus } = useRowItemFocus(
    listRef,
    findLink,
  );
  return (
    <Box
      position="relative"
      isolation="isolate"
      onFocus={({ target }) => {
        const row = listRef.current;
        const item = target.closest("li");
        if (
          !row ||
          !item ||
          item.parentElement !== row ||
          // a press on an item at the row's edge would move it from under the pointer
          !target.matches(":focus-visible")
        )
          return;
        // reveal can also stop a prior scroll when the new keyboard target is already whole
        reveal(
          Array.from(row.children).indexOf(item),
          () => row.ownerDocument.activeElement === target,
        );
      }}
    >
      {desktop && (
        <>
          <Box {...rowArrowPlace(atStart)} top={arrowTop} insetInlineStart={2}>
            <IconButton
              aria-label={`Previous ${label}`}
              {...rowArrowProps(atStart)}
              {...arrowFocus}
              onClick={(event) => {
                rememberActivation(event);
                previous();
              }}
            >
              <LuChevronLeft />
            </IconButton>
          </Box>
          <Box {...rowArrowPlace(atEnd)} top={arrowTop} insetInlineEnd={2}>
            <IconButton
              aria-label={`Next ${label}`}
              {...rowArrowProps(atEnd)}
              {...arrowFocus}
              onClick={(event) => {
                rememberActivation(event);
                next();
              }}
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
