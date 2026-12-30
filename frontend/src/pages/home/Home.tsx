import { useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { DEMO_ENDED_PARAM } from "@/constants/routes";
import { getChangeCount } from "@/lib/session";
import { SignedInHome } from "./SignedInHome";
import { Container } from "@chakra-ui/react";
import useAuthContext from "@/hooks/auth/useAuthContext";
import LoadingContent from "@/components/layout/LoadingContent";
import { scrollToPageTop } from "@/components/layout/usePageWait";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { DEMO_ENDED, HomeHero } from "./HomeHero";
import { HomeBand } from "./HomeBand";
import { WhatsOn } from "./WhatsOn";

export default function Home() {
  const status = useAuthContext()?.status ?? "resolving";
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
  if (status === "resolving") return <LoadingContent />;
  if (status === "authenticated")
    return (
      <SignedInHome
        key={getChangeCount()}
        generation={getChangeCount()}
        startedHere={startedHere}
      />
    );
  return (
    <>
      <HomeHero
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
