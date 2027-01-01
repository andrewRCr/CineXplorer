import type { RouteConfig } from "@/utilities/routeConfigResolver";
import { useMemo } from "react";
import { useOutletContext } from "react-router";
import type { MovieListResponse } from "@/types/movie";
import type { BrowseParams } from "@/types/browseTypes";
import type { ShownFilms } from "@/components/movie/collection/shownFilms";

// reusable fetcher function type
type MovieFetcher = (
    page: number,
    tmdb_page_start?: number,
) => {
    request: Promise<{ data: MovieListResponse }>;
    cancel: () => void;
};

// define the context type that matches what MovieCollectionLayout passes
interface MovieCollectionContext {
    fetcher: MovieFetcher;
    source?: string;
    query?: string;
    title?: RouteConfig["title"];
    renderPageHeader?: boolean;
    enhancedFetcher: MovieFetcher;
    browseParams?: BrowseParams;
    reportShown?: (shown: ShownFilms | undefined) => void;
}

// props interface for when used without Outlet context
interface MovieGridProps {
    fetcher?: MovieFetcher;
    source?: string;
    query?: string;
    title?: RouteConfig["title"];
    renderPageHeader?: boolean;
    enhancedFetcher?: MovieFetcher;
    browseParams?: BrowseParams;
}

interface ResolvedContext {
    fetcher: MovieFetcher | undefined;
    source: string | undefined;
    query: string | undefined;
    title: RouteConfig["title"] | undefined;
    renderPageHeader: boolean;
    enhancedFetcher: MovieFetcher | undefined;
    finalFetcher: MovieFetcher | undefined;
    browseParams: BrowseParams | undefined;
    reportShown: MovieCollectionContext["reportShown"];
}

/**
 * movie collection context hook
 *
 * **purpose:** resolves movie collection data from React Router outlet context or props.
 *
 * **responsibilities:**
 * - retrieves context passed from MovieCollectionLayout via outlet
 * - merges outlet context with direct component props (props override context)
 * - resolves final fetcher to use (enhanced fetcher if available, else base fetcher)
 * - memoizes resolved values to prevent unnecessary re-renders
 *
 * **React Router pattern:**
 * ```
 * MovieCollectionLayout (provides context)
 *   └─> Outlet
 *         └─> VirtualizedMovieGrid (consumes via this hook)
 * ```
 *
 * **why this exists:** allows VirtualizedMovieGrid to work both:
 * 1. as a child route (gets data from outlet context)
 * 2. standalone (gets data from props)
 *
 * **note:** pagination is handled internally by TanStack Query (infinite scroll),
 * not passed through this context.
 *
 * @param props - optional props to override or supplement outlet context
 * @returns resolved context with fetcher and browse params
 */
export function useMovieCollectionContext(
    props: MovieGridProps,
): ResolvedContext {
    // get context from parent layout, or use props as fallback
    const context = useOutletContext<MovieCollectionContext>();
    const {
        fetcher: contextFetcher,
        source: contextSource,
        query: contextQuery,
        title: contextTitle,
        renderPageHeader: contextRenderPageHeader,
        enhancedFetcher: contextEnhancedFetcher,
        browseParams: contextBrowseParams,
        reportShown,
    } = context || {};

    // resolve final values using props if provided, otherwise use context
    const resolvedContext = useMemo((): ResolvedContext => {
        const fetcher = props.fetcher || contextFetcher;
        const source = props.source || contextSource;
        const query = props.query || contextQuery;
        const title = props.title || contextTitle;
        // default to true (render PageHeader) unless explicitly set to false
        const renderPageHeader =
            props.renderPageHeader ?? contextRenderPageHeader ?? true;
        const enhancedFetcher = props.enhancedFetcher || contextEnhancedFetcher;
        const browseParams = props.browseParams || contextBrowseParams;

        // use the enhanced fetcher from context or props, fallback to regular fetcher
        const finalFetcher = enhancedFetcher || fetcher;

        return {
            fetcher,
            source,
            query,
            title,
            renderPageHeader,
            enhancedFetcher,
            finalFetcher,
            browseParams,
            reportShown,
        };
    }, [
        props.fetcher,
        props.source,
        props.query,
        props.title,
        props.renderPageHeader,
        props.enhancedFetcher,
        props.browseParams,
        contextFetcher,
        contextSource,
        contextQuery,
        contextTitle,
        contextRenderPageHeader,
        contextEnhancedFetcher,
        contextBrowseParams,
        reportShown,
    ]);

    return resolvedContext;
}
