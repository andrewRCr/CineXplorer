import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Box, useMediaQuery } from "@chakra-ui/react";
import { useFoldOnScroll } from "@/hooks/useFoldOnScroll";
import { ShellContext } from "./useShell";

/** narrower than `md`, or narrower than `lg` and too short for a tablet, as a phone on its side is */
function useIsPhone() {
  const [wide = false, tablet = false, tall = false] = useMediaQuery(
    ["(min-width: 64rem)", "(min-width: 48rem)", "(min-height: 30rem)"],
    { ssr: false },
  );
  return !wide && !(tablet && tall);
}

/**
 * the frame every page sits in, holding what the bars and the page need to know of each other. on a phone it folds the
 * bars to one button as the page scrolls down, keeping focus on something that shows. the filter bar's height is also
 * on the frame as `--filter-bar-height`, for styles to use.
 */
export function ShellProvider({ children }: { children: ReactNode }) {
  const [filterBarHeight, setFilterBarHeight] = useState(0);
  const isPhone = useIsPhone();
  const { folded, open } = useFoldOnScroll({
    enabled: isPhone,
    isHeld: () => false,
  });

  // a fold and an opening each take two renders before the browser paints: in the first, the folded button and the
  // parts a fold hides can all take focus, which moves to where it belongs; the second hides the one or the others
  const [settled, setSettled] = useState(folded);
  const frame = useRef<HTMLDivElement>(null);
  const foldedButton = useRef<HTMLButtonElement>(null);
  const returnLink = useRef<HTMLAnchorElement>(null);
  const pressed = useRef(false);
  useLayoutEffect(() => {
    if (folded === settled) return;
    const focused = document.activeElement;
    if (folded) {
      if (frame.current?.contains(focused) && focused?.closest("[data-folds]"))
        foldedButton.current?.focus({ preventScroll: true });
    } else {
      // a press doesn't focus a button in every browser
      if (pressed.current || focused === foldedButton.current)
        returnLink.current?.focus({ preventScroll: true });
      pressed.current = false;
    }
    // the second render has to follow the focus move and still come before the paint
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettled(folded);
  }, [folded, settled]);

  const openFromButton = useCallback(() => {
    pressed.current = true;
    open();
  }, [open]);

  const shell = useMemo(
    () => ({
      filterBarHeight,
      setFilterBarHeight,
      isPhone,
      isFolded: folded,
      isOutOfReach: folded && settled,
      isButtonShown: folded || settled,
      open,
      openFromButton,
      foldedButton,
      returnLink,
    }),
    [filterBarHeight, isPhone, folded, settled, open, openFromButton],
  );
  return (
    <ShellContext value={shell}>
      <Box
        ref={frame}
        minH="100vh"
        display="flex"
        flexDirection="column"
        bg="background"
        style={
          { "--filter-bar-height": `${filterBarHeight}px` } as CSSProperties
        }
      >
        {children}
      </Box>
    </ShellContext>
  );
}
