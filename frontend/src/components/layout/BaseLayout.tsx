import { Suspense } from "react";
import { matchPath, Outlet, useLocation } from "react-router";
import { Box } from "@chakra-ui/react";
import GoogleLogo from "@/assets/GoogleLogo";
import GitHubLogo from "@/assets/GitHubLogo";
import { ROUTES } from "@/constants/routes";
import ErrorBoundary from "@/components/core/ErrorBoundary";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import NavBar from "./navbar/NavBar";
import Footer from "./Footer";
import LoadingContent from "./LoadingContent";

function ContentLoading() {
  const provider = sessionStorage.getItem("oauth_in_progress");
  if (!provider) return <LoadingContent mode="content" />;
  const google = provider === "google";
  return (
    <LoadingContent
      mode="content"
      message={`Logging in with ${google ? "Google" : "GitHub"}...`}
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
  const authPage = [ROUTES.LOGIN, ROUTES.REGISTER, ROUTES.FORGOT_PASSWORD].some(
    (path) => matchPath(path, location.pathname),
  );
  return (
    <EntryDialogHost>
      <Box
        key={authPage ? "auth" : "app"}
        minH="100vh"
        display="flex"
        flexDirection="column"
        bg="background"
      >
        <NavBar />
        <Box flex="1" minW="0" display="flex" flexDirection="column">
          <ErrorBoundary
            resetKey={`${location.pathname}${location.search}`}
            showErrorDetails={import.meta.env.MODE === "development"}
          >
            <Suspense fallback={<ContentLoading />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </Box>
        <Footer />
      </Box>
    </EntryDialogHost>
  );
}
