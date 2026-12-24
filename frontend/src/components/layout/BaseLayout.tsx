import { Suspense } from "react";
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
import { RoutePageTitle } from "./PageTitle";

function ContentLoading() {
  const provider = sessionStorage.getItem("oauth_in_progress");
  if (!provider) return <LoadingContent mode="content" />;
  const google = provider === "google";
  return (
    <LoadingContent
      mode="content"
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
  return (
    <EntryDialogHost>
      <ShellProvider key={authPage ? "auth" : "app"}>
        <NavBar />
        <Box
          as="main"
          flex="1"
          minW="0"
          display="flex"
          flexDirection="column"
          css={clearOfTheBars}
        >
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
        </Box>
        <Footer />
        <Box display={{ base: "block", lg: "none" }}>
          <BottomBar />
        </Box>
      </ShellProvider>
    </EntryDialogHost>
  );
}
