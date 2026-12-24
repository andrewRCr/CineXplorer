import { useLayoutEffect, useState } from "react";
import { NavigationType, useNavigationType } from "react-router";
import { getChangeCount } from "@/lib/session";
import { SignedInHome } from "./SignedInHome";
import { Container } from "@chakra-ui/react";
import useAuthContext from "@/hooks/auth/useAuthContext";
import LoadingContent from "@/components/layout/LoadingContent";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { HomeHero } from "./HomeHero";
import { HomeBand } from "./HomeBand";
import { WhatsOn } from "./WhatsOn";

export default function Home() {
  const status = useAuthContext()?.status ?? "resolving";
  // how the visitor came; a press of Home's own link while on it changes the type, and isn't a visit
  const [arrival] = useState(useNavigationType());
  // the page before may have been scrolled down, and the browser goes back to that place as Home's films load
  useLayoutEffect(() => {
    if (arrival !== NavigationType.Pop) window.scrollTo(0, 0);
  }, [arrival]);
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
