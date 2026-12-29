import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { NavigationType, useNavigationType } from "react-router";
import { getChangeCount } from "@/lib/session";
import { SignedInHome } from "./SignedInHome";
import { Button, Container, Text, VisuallyHidden } from "@chakra-ui/react";
import { AuthContext } from "@/contexts/AuthContext";
import { EmptyFilmSectionFocus } from "@/contexts/EmptyFilmSectionFocus";
import useAuthContext from "@/hooks/auth/useAuthContext";
import LoadingContent from "@/components/layout/LoadingContent";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { pressArea } from "@/theme/touch-target";
import { HomeHero } from "./HomeHero";
import { HomeBand } from "./HomeBand";
import { WhatsOn } from "./WhatsOn";

export default function Home() {
  const auth = useAuthContext();
  const status = auth?.status ?? "resolving";
  const retry = auth?.retryUnresolvedSession;
  const [showedRecovery, setShowedRecovery] = useState(false);
  const checkingSession =
    status === "resolving" || (status === "authenticated" && !auth?.user);
  const showRecovery =
    checkingSession && (showedRecovery || retry !== undefined);
  if (showRecovery !== showedRecovery) setShowedRecovery(showRecovery);
  // how the visitor came; a press of Home's own link while on it changes the type, and isn't a visit
  const [arrival] = useState(useNavigationType());
  // the page before may have been scrolled down, and the browser goes back to that place as Home's films load
  useLayoutEffect(() => {
    if (arrival !== NavigationType.Pop) window.scrollTo(0, 0);
  }, [arrival]);
  const retryControl = useRef<HTMLButtonElement>(null);
  const homeHeading = useRef<HTMLHeadingElement | null>(null);
  const recoveryHadFocus = useRef(false);
  const recoveryRef = useCallback(
    (container: HTMLDivElement | null) => () => {
      recoveryHadFocus.current =
        container?.contains(document.activeElement) ?? false;
    },
    [],
  );
  const settledHeadingRef = useCallback(
    (heading: HTMLHeadingElement | null) => {
      homeHeading.current = heading;
      if (!heading || !recoveryHadFocus.current) return;
      recoveryHadFocus.current = false;
      if (document.activeElement === document.body) {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: "nearest" });
      }
    },
    [],
  );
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
    content = <LoadingContent mode="content" />;
  } else if (status === "authenticated") {
    content = (
      <SignedInHome
        key={getChangeCount()}
        generation={getChangeCount()}
        headingRef={settledHeadingRef}
      />
    );
  } else {
    content = (
      <>
        <HomeHero headingRef={settledHeadingRef} />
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
