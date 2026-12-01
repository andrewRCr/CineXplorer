import { useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router";
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";

const SearchResults = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialQuery = searchParams.get("query") || "";

  // handle empty search query - redirect to home
  useEffect(() => {
    if (!initialQuery.trim()) {
      void navigate("/", { replace: true });
    }
  }, [initialQuery, navigate]);

  // if no query, don't render anything (will redirect)
  if (!initialQuery.trim()) {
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
