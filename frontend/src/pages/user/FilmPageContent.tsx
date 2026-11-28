import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { Box, Flex, Text } from "@chakra-ui/react";
import { TextLink } from "@/components/common";
import { FilmPageHeading } from "./FilmPageHeading";

export function FilmPageContent({
  title,
  heading,
  showEmpty,
  empty,
  children,
}: {
  title: string;
  heading: RefObject<HTMLHeadingElement | null>;
  showEmpty: boolean;
  empty: ReactNode;
  children: ReactNode;
}) {
  const lastFocused = useRef<EventTarget | null>(null);
  const restoreHeading = useRef(false);
  const attach = useCallback((part: HTMLDivElement | null) => {
    if (!part) return;
    // Capture focus before React removes this part and its portals.
    return () => {
      const active = document.activeElement;
      const previous = lastFocused.current;
      restoreHeading.current =
        part.contains(active) ||
        previous === active ||
        (active === document.body &&
          previous instanceof Node &&
          !previous.isConnected);
      lastFocused.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!restoreHeading.current) return;
    restoreHeading.current = false;
    heading.current?.focus();
  }, [heading, showEmpty]);

  return (
    <Box py={4}>
      <FilmPageHeading ref={heading}>{title}</FilmPageHeading>
      <Box
        key={showEmpty ? "empty" : "sections"}
        ref={attach}
        onFocusCapture={({ target }) => {
          // React also sends focus events from the portaled Arrange dialog.
          lastFocused.current = target;
        }}
        onBlurCapture={({ target }) => {
          // A card can disappear while the other read is still settling.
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
      <Flex align="center" gap={3} wrap="wrap" mt={2}>
        <TextLink to="/browse">Explore films</TextLink>
        {action}
      </Flex>
    </Box>
  );
}
