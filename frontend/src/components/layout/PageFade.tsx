import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { Box } from "@chakra-ui/react";
import { NavigationType, useLocation, useNavigationType } from "react-router";
import { readBackState } from "@/components/navigation/backSteps";
import { ROUTES } from "@/constants/routes";
import { pageMotion, prefersReducedMotion } from "@/theme/page-motion";
import { catalogWindow } from "@/utilities/catalogWindow";
import { isRecord } from "@/utilities/typeGuards";
import { hasPageWait } from "./usePageWait";

const FadeAfterWait = createContext<((path: string) => void) | null>(null);
const PageOpening = createContext<(() => () => void) | null>(null);

function pagePath(path: string) {
  if (catalogWindow(path)) return ROUTES.BROWSE;
  return path.replace(/\/+$/, "").toLowerCase() || "/";
}

function useFadeTarget() {
  const element = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | undefined>(undefined);
  const stop = useCallback(() => {
    animation.current?.cancel();
    animation.current = undefined;
  }, []);
  const fade = useCallback(() => {
    const target = element.current;
    if (!target?.isConnected || prefersReducedMotion()) return;
    stop();
    animation.current = target.animate?.(
      [{ opacity: 0 }, {}],
      pageMotion.pageFade,
    );
  }, [stop]);
  return { element, fade, stop };
}

// eslint-disable-next-line react-refresh/only-export-components -- the hook shares the wait's private context
export function useFadeAfterWait() {
  return useContext(FadeAfterWait);
}

/** registers a page that opens itself in its own layout effects */
// eslint-disable-next-line react-refresh/only-export-components -- the hook shares the opening's private context
export function useOpensPage() {
  const register = useContext(PageOpening);
  useLayoutEffect(() => register?.(), [register]);
}

/** gives a held area a narrower replacement, with persistent controls outside it */
export function HeldPageContent({ children }: { children: ReactNode }) {
  const { element, fade } = useFadeTarget();
  return (
    <FadeAfterWait value={fade}>
      <Box ref={element}>{children}</Box>
    </FadeAfterWait>
  );
}

export function PageFade({
  previousPageRef,
  children,
}: {
  previousPageRef: RefObject<string | undefined>;
  children: ReactNode;
}) {
  const location = useLocation();
  const { pathname } = location;
  const state: unknown = location.state;
  const navigation = useNavigationType();
  const path = pagePath(pathname);
  const { element, fade, stop } = useFadeTarget();
  const ownOpenings = useRef(0);
  const register = useCallback(() => {
    ownOpenings.current++;
    return () => {
      ownOpenings.current--;
    };
  }, []);
  const fadeAfterWait = useCallback(
    (finishedPath: string) => {
      if (
        previousPageRef.current === pagePath(finishedPath) &&
        !ownOpenings.current
      )
        fade();
    },
    [fade, previousPageRef],
  );

  useLayoutEffect(() => {
    const previous = previousPageRef.current;
    previousPageRef.current = path;
    if (previous === undefined || previous === path) return;
    stop();
    const returning =
      navigation === NavigationType.Pop ||
      (isRecord(state) && state.restoreScroll === true) ||
      readBackState(state).landing !== undefined;
    // the outlet's layout effects have already registered any wait or opening of its own
    if (!returning && !ownOpenings.current && !hasPageWait(pathname)) fade();
  }, [fade, navigation, path, pathname, previousPageRef, state, stop]);

  return (
    <PageOpening value={register}>
      <FadeAfterWait value={fadeAfterWait}>
        <Box
          ref={element}
          display="flex"
          flexDirection="column"
          flex="1"
          minW="0"
          w="full"
        >
          {children}
        </Box>
      </FadeAfterWait>
    </PageOpening>
  );
}
