import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { Box } from "@chakra-ui/react";
import { useLocation, useNavigationType } from "react-router";
import { ROUTES } from "@/constants/routes";
import { catalogWindow } from "@/utilities/catalogWindow";
import {
  FadeAfterWait,
  isPageReturn,
  PageOpening,
  ShownWhileWaiting,
  useFadeTarget,
  usePageFadeParts,
} from "./usePageFade";
import { hasPageWait } from "./usePageWait";

function pagePath(path: string) {
  if (catalogWindow(path)) return ROUTES.BROWSE;
  return path.replace(/\/+$/, "").toLowerCase() || "/";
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
  const { ref: shownWhileWaiting, fade: fadeShown } = usePageFadeParts();
  const ownOpenings = useRef(0);
  const register = useCallback(() => {
    ownOpenings.current++;
    return () => {
      ownOpenings.current--;
    };
  }, []);
  const fadeAfterWait = useCallback(
    (finishedPath: string, isHandover?: boolean) => {
      if (
        previousPageRef.current === pagePath(finishedPath) &&
        !ownOpenings.current
      ) {
        if (isHandover) fadeShown();
        else fade();
      }
    },
    [fade, fadeShown, previousPageRef],
  );

  useLayoutEffect(() => {
    const previous = previousPageRef.current;
    previousPageRef.current = path;
    if (previous === undefined || previous === path) return;
    stop();
    // the outlet's layout effects have already registered any wait or opening of its own
    if (isPageReturn(navigation, state) || ownOpenings.current) return;
    // what waits fades in at the wait's end
    if (hasPageWait(pathname)) fadeShown();
    else fade();
  }, [
    fade,
    fadeShown,
    navigation,
    path,
    pathname,
    previousPageRef,
    state,
    stop,
  ]);

  return (
    <PageOpening value={register}>
      <FadeAfterWait value={fadeAfterWait}>
        <ShownWhileWaiting value={shownWhileWaiting}>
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
        </ShownWhileWaiting>
      </FadeAfterWait>
    </PageOpening>
  );
}
