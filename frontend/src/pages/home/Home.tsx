import { useLayoutEffect, useState } from "react";
import { NavigationType, useNavigationType } from "react-router";
import { getChangeCount } from "@/lib/session";
import { SignedInHome } from "./SignedInHome";
import { Button, Container, Text, VisuallyHidden } from "@chakra-ui/react";
import { AuthContext } from "@/contexts/AuthContext";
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
  if (showRecovery)
    return (
      <Container {...pageContainerProps}>
        <VisuallyHidden as="h1">Home</VisuallyHidden>
        <Text role="status" mt={4} mb={3}>
          Couldn't check your sign-in.
        </Text>
        <Button
          variant="outline"
          css={pressArea()}
          aria-disabled={!retry || undefined}
          onClick={retry}
        >
          Retry
        </Button>
        <AuthContext.Provider value={null}>
          <WhatsOn />
        </AuthContext.Provider>
      </Container>
    );
  if (status === "resolving") return <LoadingContent mode="content" />;
  if (status === "authenticated")
    return (
      <SignedInHome key={getChangeCount()} generation={getChangeCount()} />
    );
  return (
    <>
      <HomeHero />
      <Container {...pageContainerProps}>
        <WhatsOn />
      </Container>
      <HomeBand />
    </>
  );
}
