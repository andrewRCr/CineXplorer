import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";
import { ROUTES } from "@/constants/routes";
import { urlNormalization } from "@/utilities/urlNormalization";

const SearchResults = () => {
  const { key, search } = useLocation();
  const navigate = useNavigate();
  const initialQuery = new URLSearchParams(search).get("query")?.trim();

  // handle empty search query - redirect to home
  useEffect(() => {
    if (!initialQuery) {
      void navigate(ROUTES.HOME, urlNormalization(key));
    }
  }, [initialQuery, key, navigate]);

  // if no query, don't render anything (will redirect)
  if (!initialQuery) {
    return null;
  }

  // VirtualizedMovieGrid provides:
  // - page header with title from routeConfigHelper.ts
  // - search fetcher from routeConfigHelper.ts
  // - infinite scroll with virtualization
  // - scroll position persistence keyed by search query
  return <VirtualizedMovieGrid />;
};

export default SearchResults;
