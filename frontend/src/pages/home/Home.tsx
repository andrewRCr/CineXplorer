import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useSearchParams } from "react-router";
import { DEMO_ENDED_PARAM } from "@/constants/routes";
import { getChangeCount } from "@/lib/session";
import { SignedInHome } from "./SignedInHome";
import { Button, Container, Text, VisuallyHidden } from "@chakra-ui/react";
import { AuthContext } from "@/contexts/AuthContext";
import { EmptyFilmSectionFocus } from "@/contexts/EmptyFilmSectionFocus";
import useAuthContext from "@/hooks/auth/useAuthContext";
import LoadingContent from "@/components/layout/LoadingContent";
import { scrollToPageTop } from "@/components/layout/usePageWait";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { pressArea } from "@/theme/touch-target";
import { DEMO_ENDED, HomeHero } from "./HomeHero";
import { HomeBand } from "./HomeBand";
import { WhatsOn } from "./WhatsOn";

function inViewport(element: HTMLElement) {
  const { top, bottom, left, right } = element.getBoundingClientRect();
  return (
    top < window.innerHeight &&
    bottom > 0 &&
    left < window.innerWidth &&
    right > 0
  );
}

function visibleKeyboardFocus(element: Element | null) {
  return element instanceof HTMLElement &&
    element.matches(":focus-visible") &&
    inViewport(element)
    ? element
    : null;
}

function keepRecoveryFocus(
  heading: HTMLHeadingElement,
  restoreHeading: boolean,
  outside: HTMLElement | null,
) {
  if (restoreHeading && document.activeElement === document.body) {
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "nearest" });
  } else if (
    outside &&
    document.activeElement === outside &&
    !inViewport(outside)
  ) {
    outside.scrollIntoView({ block: "nearest" });
  }
}

const modifierKeys = new Set([
  "Alt",
  "AltGraph",
  "CapsLock",
  "Control",
  "Fn",
  "FnLock",
  "Hyper",
  "Meta",
  "NumLock",
  "ScrollLock",
  "Shift",
  "Super",
  "Symbol",
  "SymbolLock",
]);

function keepRecoveredFooterVisible(focused: HTMLElement) {
  if (!focused.closest("footer") || focused !== document.activeElement) return;

  const input = new AbortController();
  const stop = () => {
    observer.disconnect();
    input.abort();
  };
  // a catalogue row can push the footer down after the recovered Home heading has mounted
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (document.activeElement !== focused) stop();
      else if (entry && entry.intersectionRatio < 1)
        focused.scrollIntoView({ block: "nearest" });
    },
    { threshold: 1 },
  );
  observer.observe(focused);
  focused.addEventListener("focusout", stop, { signal: input.signal });
  const options = { capture: true, passive: true, signal: input.signal };
  document.addEventListener(
    "keydown",
    ({ key }) => {
      if (!modifierKeys.has(key)) stop();
    },
    options,
  );
  for (const event of ["wheel", "touchstart", "pointerdown"])
    document.addEventListener(event, stop, options);
  return stop;
}

export default function Home() {
  const auth = useAuthContext();
  const status = auth?.status ?? "resolving";
  const retry = auth?.retryUnresolvedSession;
  const [showedRecovery, setShowedRecovery] = useState(false);
  const checkingSession =
    status === "resolving" || (status === "authenticated" && !auth?.user);
  const showRecovery =
    checkingSession && (showedRecovery || retry !== undefined);
  if (showRecovery && !showedRecovery) setShowedRecovery(true);
  const { pathname } = useLocation();
  // Home stays mounted when its own link is pressed
  useLayoutEffect(() => scrollToPageTop(pathname), [pathname]);
  const [params, setParams] = useSearchParams();
  const marked = params.has(DEMO_ENDED_PARAM);
  // the marker leaves the address at once, so that a reload or a shared link doesn't say it again
  const [demoEnded, setDemoEnded] = useState(marked);
  useEffect(() => {
    if (!marked) return;
    setParams(
      (current) => {
        const rest = new URLSearchParams(current);
        rest.delete(DEMO_ENDED_PARAM);
        return rest;
      },
      { replace: true },
    );
  }, [marked, setParams]);
  // word of a demo that ended is nothing to say to whoever has signed in since, when they sign out
  if (demoEnded && status === "authenticated") setDemoEnded(false);
  const [startedHere, setStartedHere] = useState(false);
  const retryControl = useRef<HTMLButtonElement>(null);
  const homeHeading = useRef<HTMLHeadingElement | null>(null);
  const recoveryHadFocus = useRef(false);
  const visibleOutsideFocus = useRef<HTMLElement | null>(null);
  const stopWatchingFooter = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    if (showRecovery) return;
    return () => stopWatchingFooter.current?.();
  }, [showRecovery]);
  const recoveryRef = useCallback(
    (container: HTMLDivElement | null) => () => {
      const focused = document.activeElement;
      recoveryHadFocus.current = container?.contains(focused) ?? false;
      visibleOutsideFocus.current = recoveryHadFocus.current
        ? null
        : visibleKeyboardFocus(focused);
    },
    [],
  );
  const settledHeadingRef = useCallback(
    (heading: HTMLHeadingElement | null) => {
      homeHeading.current = heading;
      if (!heading) return;
      const outside = visibleOutsideFocus.current;
      keepRecoveryFocus(heading, recoveryHadFocus.current, outside);
      recoveryHadFocus.current = false;
      visibleOutsideFocus.current = null;
      setShowedRecovery(false);
      // the footer lives outside the changing Home heading
      if (outside) {
        stopWatchingFooter.current?.();
        stopWatchingFooter.current = keepRecoveredFooterVisible(outside);
      }
    },
    [],
  );
  const waitingHeadingRef = useCallback((heading: HTMLHeadingElement) => {
    keepRecoveryFocus(
      heading,
      recoveryHadFocus.current,
      visibleOutsideFocus.current,
    );
    return () => {
      const focused = document.activeElement;
      recoveryHadFocus.current = focused === heading;
      visibleOutsideFocus.current = recoveryHadFocus.current
        ? null
        : visibleKeyboardFocus(focused);
    };
  }, []);
  const emptySectionTarget = useCallback(
    () => retryControl.current ?? homeHeading.current,
    [],
  );

  let content: ReactNode;
  if (showRecovery) {
    content = (
      <Container {...pageContainerProps} ref={recoveryRef}>
        <VisuallyHidden as="h1">Home</VisuallyHidden>
        <Text role="status" mt={4} mb={3}>
          Couldn't check your sign-in.
        </Text>
        <Button
          ref={retryControl}
          variant="outline"
          css={pressArea()}
          aria-disabled={!retry || undefined}
          onClick={retry}
        >
          Retry
        </Button>
        <AuthContext.Provider value={null}>
          <WhatsOn publicOnly />
        </AuthContext.Provider>
      </Container>
    );
  } else if (status === "resolving") {
    content = <LoadingContent />;
  } else if (status === "authenticated") {
    content = (
      <SignedInHome
        key={getChangeCount()}
        generation={getChangeCount()}
        headingRef={settledHeadingRef}
        waitingHeadingRef={showedRecovery ? waitingHeadingRef : undefined}
        startedHere={startedHere}
      />
    );
  } else {
    content = (
      <>
        <HomeHero
          headingRef={settledHeadingRef}
          notice={demoEnded ? DEMO_ENDED : undefined}
          onStart={() => setStartedHere(true)}
        />
        <Container {...pageContainerProps}>
          <WhatsOn />
        </Container>
        <HomeBand />
      </>
    );
  }
  return (
    <EmptyFilmSectionFocus value={emptySectionTarget}>
      {content}
    </EmptyFilmSectionFocus>
  );
}
