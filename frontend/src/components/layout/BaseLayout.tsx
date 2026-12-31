import { Suspense, useRef } from "react";
import { Outlet, useLocation } from "react-router";
import { Box } from "@chakra-ui/react";
import GoogleLogo from "@/assets/GoogleLogo";
import GitHubLogo from "@/assets/GitHubLogo";
import { clearOfTheBars } from "@/theme/scroll-margin";
import { signInRoute } from "@/utilities/returnPath";
import ErrorBoundary from "@/components/core/ErrorBoundary";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { getRouteTitle, setPageTitle } from "@/utilities/pageTitle";
import NavBar from "./navbar/NavBar";
import { BottomBar } from "./shell/BottomBar";
import { ShellProvider } from "./shell/ShellProvider";
import Footer from "./Footer";
import LoadingContent from "./LoadingContent";
import { PageFade } from "./PageFade";
import { RoutePageTitle } from "./PageTitle";

function ContentLoading() {
  const provider = sessionStorage.getItem("oauth_in_progress");
  if (!provider) return <LoadingContent />;
  const google = provider === "google";
  return (
    <LoadingContent
      message={`Signing in with ${google ? "Google" : "GitHub"}...`}
      icon={
        google ? (
          <GoogleLogo size={64} />
        ) : (
          <Box color="foreground">
            <GitHubLogo size={64} />
          </Box>
        )
      }
    />
  );
}

export default function BaseLayout() {
  const location = useLocation();
  const authPage = signInRoute(location.pathname);
  const previousPageRef = useRef<string>(undefined);
  return (
    <EntryDialogHost>
      <ShellProvider frame={authPage ? "auth" : "app"}>
        <NavBar />
        <Box
          as="main"
          flex="1"
          minW="0"
          display="flex"
          flexDirection="column"
          css={clearOfTheBars}
        >
          <PageFade previousPageRef={previousPageRef}>
            <ErrorBoundary
              resetKey={`${location.pathname}${location.search}`}
              showErrorDetails={import.meta.env.MODE === "development"}
              onError={() =>
                setPageTitle(getRouteTitle(location.pathname, "error"))
              }
            >
              <Suspense
                fallback={
                  <RoutePageTitle>
                    <ContentLoading />
                  </RoutePageTitle>
                }
              >
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </PageFade>
        </Box>
        <Footer />
        <Box display={{ base: "block", lg: "none" }}>
          <BottomBar />
        </Box>
      </ShellProvider>
    </EntryDialogHost>
  );
}
