import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { Box, Flex, Text } from "@chakra-ui/react";
import type { PickerHandoff } from "@/components/movie/library/OrderedListPicker";
import { TextLink } from "@/components/common";
import { onTouch, pressArea } from "@/theme/touch-target";
import { FilmPageHeading } from "./FilmPageHeading";

export function FilmPageContent({
  title,
  heading,
  showEmpty,
  getAddField,
  getAddHandoff,
  openAddField,
  empty,
  children,
}: {
  title: string;
  heading: RefObject<HTMLHeadingElement | null>;
  showEmpty: boolean;
  getAddField: () => HTMLElement | null;
  getAddHandoff: () => PickerHandoff | undefined;
  openAddField: (handoff: PickerHandoff) => boolean;
  empty: ReactNode;
  children: ReactNode;
}) {
  const lastFocused = useRef<EventTarget | null>(null);
  const restoreFocus = useRef<PickerHandoff | "heading" | null>(null);
  const attach = useCallback(
    (part: HTMLDivElement | null) => {
      if (!part) return;
      // capture focus before React removes this part and its portals
      return () => {
        const active = document.activeElement;
        const previous = lastFocused.current;
        const ownedFocus =
          part.contains(active) ||
          previous === active ||
          (active === document.body &&
            previous instanceof Node &&
            !previous.isConnected);
        if (ownedFocus)
          restoreFocus.current =
            (showEmpty && previous === getAddField()
              ? getAddHandoff()
              : undefined) ?? "heading";
        lastFocused.current = null;
      };
    },
    [getAddField, getAddHandoff, showEmpty],
  );

  useLayoutEffect(() => {
    const target = restoreFocus.current;
    restoreFocus.current = null;
    if (target === "heading") heading.current?.focus();
    else if (target && !openAddField(target))
      heading.current?.focus({ preventScroll: true });
  }, [openAddField, heading, showEmpty]);

  return (
    <Box py={4}>
      <FilmPageHeading ref={heading}>{title}</FilmPageHeading>
      <Box
        key={showEmpty ? "empty" : "sections"}
        ref={attach}
        onFocusCapture={({ target }) => {
          // React also sends focus events from the portaled Arrange dialog
          lastFocused.current = target;
        }}
        onBlurCapture={({ target }) => {
          // a card can disappear while the other read is still settling
          queueMicrotask(() => {
            if (lastFocused.current === target && target.isConnected) {
              lastFocused.current = null;
            }
          });
        }}
      >
        {showEmpty ? empty : children}
      </Box>
    </Box>
  );
}

export function FilmPageEmpty({
  title,
  children,
  action,
}: {
  title: string;
  children: string;
  action?: ReactNode;
}) {
  return (
    <Box bg="layer-01" borderRadius="md" p={4}>
      <Text as="strong">{title}</Text>
      <Text color="on-muted" mt={1}>
        {children}
      </Text>
      <Flex
        align="center"
        columnGap={3}
        rowGap="max({spacing.3}, 12px)"
        wrap="wrap"
        mt={2}
        css={onTouch({ mt: "12px" })}
      >
        <TextLink to="/browse" minH="24px" css={pressArea()}>
          Explore films
        </TextLink>
        {action}
      </Flex>
    </Box>
  );
}
