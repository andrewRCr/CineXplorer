import { useLayoutEffect } from "react";
import { useLocation } from "react-router";
import { getChangeCount } from "@/lib/session";
import { SignedInHome } from "./SignedInHome";
import { Container } from "@chakra-ui/react";
import useAuthContext from "@/hooks/auth/useAuthContext";
import LoadingContent from "@/components/layout/LoadingContent";
import { scrollToPageTop } from "@/components/layout/usePageWait";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { HomeHero } from "./HomeHero";
import { HomeBand } from "./HomeBand";
import { WhatsOn } from "./WhatsOn";

export default function Home() {
  const status = useAuthContext()?.status ?? "resolving";
  const { pathname } = useLocation();
  // Home stays mounted when its own link is pressed
  useLayoutEffect(() => scrollToPageTop(pathname), [pathname]);
  if (status === "resolving") return <LoadingContent />;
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
