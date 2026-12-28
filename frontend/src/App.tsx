import { ROUTES } from "@/constants/routes";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { lazy, Suspense, type ReactNode } from "react";
import "./App.css";
import { urlNormalization } from "@/utilities/urlNormalization";

import MovieCollectionLayout from "./components/movie/collection/MovieCollectionLayout";
import AppLayout from "./components/layout/AppLayout";
import AuthLayout from "./components/layout/AuthLayout";
import BaseLayout from "./components/layout/BaseLayout";
import LoadingContent from "./components/layout/LoadingContent";
import { RoutePageTitle } from "@/components/layout/PageTitle";
import { getRouteTitle, setPageTitle } from "@/utilities/pageTitle";
import AuthContextProvider from "./components/auth/AuthContextProvider";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import ErrorBoundary from "./components/core/ErrorBoundary";
// the page most presses open, so its code comes with the app
import MovieDetail from "./pages/movie/MovieDetail";

// lazy load page components
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/legal/TermsOfService"));
const Home = lazy(() => import("./pages/home/Home"));
const Browse = lazy(() => import("./pages/movie/Browse"));
const BrowseSequential = import.meta.env.DEV
  ? lazy(() => import("./pages/movie/BrowseSequential"))
  : null;
const NowPlaying = lazy(() => import("./pages/movie/NowPlaying"));
const Upcoming = lazy(() => import("./pages/movie/Upcoming"));
const Login = lazy(() => import("./pages/user/Login"));
const TestLogin = import.meta.env.DEV
  ? lazy(() => import("./pages/user/TestLogin"))
  : null;
const Register = lazy(() => import("./pages/user/Register"));
const ForgotPassword = lazy(() => import("./pages/user/ForgotPassword"));
const LibraryHistory = lazy(() => import("./pages/user/LibraryHistory"));
const Library = lazy(() => import("./pages/user/Library"));
const Watchlist = lazy(() => import("./pages/user/Watchlist"));
const PersonDetail = lazy(() => import("./pages/person/PersonDetail"));
const SearchResults = lazy(() => import("./pages/movie/SearchResults"));
const TypographyDebug = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/TypographyDebug"))
  : null;
const ThemeDebug = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/theme-debug/ThemeDebug"))
  : null;
const LayoutDebug = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/LayoutDebug"))
  : null;
const NotFound = lazy(() => import("./pages/core/NotFound"));
const Forbidden = lazy(() => import("./pages/core/Forbidden"));

function FeaturedRedirect() {
  const { key } = useLocation();
  return (
    <>
      <LoadingContent />
      <Navigate to={ROUTES.HOME} {...urlNormalization(key)} />
    </>
  );
}

function titledPage(page: ReactNode) {
  return <RoutePageTitle>{page}</RoutePageTitle>;
}

const App: React.FC = () => {
  return (
    <ErrorBoundary
      showErrorDetails={import.meta.env.MODE === "development"}
      onError={() =>
        setPageTitle(getRouteTitle(window.location.pathname, "error"))
      }
    >
      <BrowserRouter>
        <AuthContextProvider>
          <Suspense fallback={titledPage(<LoadingContent />)}>
            <Routes>
              <Route element={<BaseLayout />}>
                <Route element={<AuthLayout />}>
                  <Route path={ROUTES.LOGIN} element={titledPage(<Login />)} />
                  <Route
                    path={ROUTES.REGISTER}
                    element={titledPage(<Register />)}
                  />
                  <Route
                    path={ROUTES.FORGOT_PASSWORD}
                    element={titledPage(<ForgotPassword />)}
                  />
                </Route>

                {/* content routes - full app layout */}
                <Route element={<AppLayout />}>
                  <Route
                    path={ROUTES.PRIVACY}
                    element={titledPage(<PrivacyPolicy />)}
                  />
                  <Route
                    path={ROUTES.TERMS}
                    element={titledPage(<TermsOfService />)}
                  />
                  {/* Home is the canonical landing page */}
                  <Route path={ROUTES.HOME} element={titledPage(<Home />)} />
                  {/* /featured redirects to Home (alias for explicit nav reference) */}
                  <Route
                    path={ROUTES.FEATURED}
                    element={<FeaturedRedirect />}
                  />
                  {/* pages that need a signed-in user */}
                  <Route element={<ProtectedRoute />}>
                    <Route
                      path={ROUTES.WATCHLIST}
                      element={titledPage(<Watchlist />)}
                    />
                    <Route
                      path={ROUTES.LIBRARY}
                      element={titledPage(<Library />)}
                    />
                    <Route
                      path={ROUTES.HISTORY}
                      element={titledPage(<LibraryHistory />)}
                    />
                  </Route>

                  {/* Browse routes - main layout (title in GridHeader) */}
                  <Route
                    path={ROUTES.BROWSE}
                    element={
                      <MovieCollectionLayout
                        showBrowseControls={true}
                        renderPageHeader={false}
                      />
                    }
                  >
                    <Route index element={titledPage(<Browse />)} />
                    <Route
                      path="now-playing"
                      element={titledPage(<NowPlaying />)}
                    />
                    <Route path="upcoming" element={titledPage(<Upcoming />)} />
                  </Route>

                  {BrowseSequential && (
                    <Route
                      path={ROUTES.BROWSE_SEQUENTIAL}
                      element={
                        <MovieCollectionLayout
                          showBrowseControls
                          renderPageHeader
                        />
                      }
                    >
                      <Route index element={titledPage(<BrowseSequential />)} />
                    </Route>
                  )}

                  {/* search results with shared layout (title in GridHeader) */}
                  <Route
                    path={ROUTES.SEARCH_RESULTS}
                    element={
                      <MovieCollectionLayout
                        showBrowseControls={false}
                        renderPageHeader={false}
                      />
                    }
                  >
                    <Route index element={titledPage(<SearchResults />)} />
                  </Route>
                  <Route path={ROUTES.MOVIE_DETAIL} element={<MovieDetail />} />
                  <Route
                    path={ROUTES.PERSON_DETAIL}
                    element={<PersonDetail />}
                  />
                  {TypographyDebug && (
                    <Route
                      path={ROUTES.TYPOGRAPHY_TEST}
                      element={titledPage(<TypographyDebug />)}
                    />
                  )}
                  {ThemeDebug && (
                    <Route
                      path="/dev/theme-debug"
                      element={titledPage(<ThemeDebug />)}
                    />
                  )}
                  {LayoutDebug && (
                    <Route
                      path="/dev/layout-debug"
                      element={titledPage(<LayoutDebug />)}
                    />
                  )}
                  {/* system pages */}
                  <Route
                    path="/forbidden"
                    element={titledPage(<Forbidden />)}
                  />
                  {/* catch-all 404 route - must be last */}
                  <Route path="*" element={titledPage(<NotFound />)} />
                </Route>
              </Route>

              {TestLogin && (
                <Route element={<ProtectedRoute />}>
                  <Route
                    path={ROUTES.TEST_LOGIN}
                    element={titledPage(<TestLogin />)}
                  />
                </Route>
              )}
            </Routes>
          </Suspense>
        </AuthContextProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;
