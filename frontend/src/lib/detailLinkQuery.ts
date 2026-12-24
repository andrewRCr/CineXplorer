// what belongs to the page itself, and not to the collection behind it
const pageParams = new Set(["role", "page", "tmdb_page_start"]);

/**
 * the query a link to a film or a person carries from the page it is on, so the collection the visitor came from stays
 * known. a card's own source and query win over the address's.
 */
export function detailLinkQuery(
    searchParams: URLSearchParams,
    source?: string,
    query?: string,
): string {
    const params = Object.fromEntries(
        [...searchParams].filter(
            ([key, value]) => value && !pageParams.has(key),
        ),
    );

    if (source) params.from = source;
    if (query) params.query = query;

    const queryString = Object.entries(params)
        .map(
            ([key, value]) =>
                `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
        )
        .join("&");
    return queryString ? `?${queryString}` : "";
}
