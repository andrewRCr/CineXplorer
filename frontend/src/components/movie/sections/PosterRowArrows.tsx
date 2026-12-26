import { Box, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useRowItemFocus } from "./useRowItemFocus";
import { rowArrowPlace, rowArrowProps } from "./rowArrowProps";
import type { usePosterScroll } from "./usePosterScroll";

function posterLink(item: Element) {
  return item.querySelector<HTMLAnchorElement>("a[data-card-title]");
}

export function PosterRowArrows({
  desktop,
  scroll: { atStart, atEnd, previous, next, revealFocusedItem },
  listRef,
  children,
  label = "films",
  arrowTop = "50%",
  findLink = posterLink,
}: {
  desktop: boolean;
  scroll: Pick<
    ReturnType<typeof usePosterScroll>,
    "atStart" | "atEnd" | "previous" | "next" | "revealFocusedItem"
  >;
  listRef: RefObject<HTMLUListElement | null>;
  children: ReactNode;
  label?: string;
  arrowTop?: string;
  findLink?: (item: Element) => HTMLAnchorElement | null;
}) {
  const {
    arrowFocus,
    rememberActivation,
    guardHeldEnter,
    rememberKeyboardFocus,
  } = useRowItemFocus(listRef, findLink);
  const tabFrame = useRef(0);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.altKey || event.metaKey || event.ctrlKey)
        return;
      cancelAnimationFrame(tabFrame.current);
      // Tab can enter this row from anywhere in the document
      tabFrame.current = requestAnimationFrame(() => {
        tabFrame.current = 0;
      });
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      cancelAnimationFrame(tabFrame.current);
    };
  }, []);
  return (
    <Box
      position="relative"
      isolation="isolate"
      onKeyDownCapture={guardHeldEnter}
      onPointerDownCapture={() => rememberKeyboardFocus(null)}
      onFocus={({ target }) => {
        // an arrow handoff or a menu returning focus doesn't move the row
        if (!tabFrame.current) return;
        const row = listRef.current;
        const item = target.closest("li");
        if (!row || !item || item.parentElement !== row) return;
        cancelAnimationFrame(tabFrame.current);
        tabFrame.current = 0;
        rememberKeyboardFocus(target);
        revealFocusedItem(target);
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
