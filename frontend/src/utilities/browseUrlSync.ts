import {
    type BrowseParams,
    type SortOptionValue,
    BROWSE_PARAM_KEYS,
} from "@/types/browseTypes";
import { DEFAULT_SORT } from "@/constants/browseDefaults";
import {
    certificationOptions,
    genreOptions,
    languageOptions,
    sortOptions,
} from "@/constants/browseOptions";
import { filterRatings, filterYears } from "@/constants/filterBounds";
import { isDefaultSort } from "@/utilities/browseParamUtils";

/**
 * parses browse parameters from URL query string
 *
 * extracts all browse state from URL query parameters, returning a complete
 * BrowseParams object. missing parameters receive their default values.
 *
 * @param search - the URL query string (location.search)
 * @returns complete BrowseParams object populated from URL (or defaults for missing params)
 */
export function parseBrowseParamsFromUrl(search: string): BrowseParams {
    const params = new URLSearchParams(search);

    // note: movie search query is NOT parsed here - it flows through a separate path
    // (URL ?query= → searchQuery memo in MovieCollectionLayout → context.query)
    const genres =
        params
            .get("genres")
            ?.split(",")
            .filter(Boolean)
            .map((g) => parseInt(g))
            .filter((g) => !isNaN(g)) || [];
    const sortBy = (params.get("sortBy") as SortOptionValue) || DEFAULT_SORT;
    const minYear = params.get("minYear") || "";
    const maxYear = params.get("maxYear") || "";
    const minRating = params.get("minRating") || "";
    const maxRating = params.get("maxRating") || "";
    const language = params.get("language") || "";
    const certifications =
        params.get("certifications")?.split(",").filter(Boolean) || [];

    return {
        genres,
        minYear,
        maxYear,
        minRating,
        maxRating,
        sortBy,
        language,
        certifications,
    };
}

/**
 * generates URL query string from browse parameters
 *
 * only includes non-default values to keep URLs clean:
 * - empty strings and empty arrays are omitted
 * - default sort is omitted
 *
 * note: this generates only browse params. movie search query is handled
 * separately via searchUrlSync.ts.
 *
 * @param browseParams - browse parameters to serialize
 * @returns URL query string (without leading "?")
 *
 * @example
 * generateBrowseUrl({ genres: [28, 35], sortBy: "vote_average.desc", ... })
 * // => "genres=28,35&sortBy=vote_average.desc"
 */
export function generateBrowseUrl(browseParams: BrowseParams): string {
    const params = new URLSearchParams();

    // genres (array)
    if (browseParams.genres.length > 0) {
        params.set("genres", browseParams.genres.join(","));
    }

    // sort (only if non-default)
    if (!isDefaultSort(browseParams.sortBy)) {
        params.set("sortBy", browseParams.sortBy);
    }

    // year range
    if (browseParams.minYear) {
        params.set("minYear", browseParams.minYear);
    }
    if (browseParams.maxYear) {
        params.set("maxYear", browseParams.maxYear);
    }

    // rating range
    if (browseParams.minRating) {
        params.set("minRating", browseParams.minRating);
    }
    if (browseParams.maxRating) {
        params.set("maxRating", browseParams.maxRating);
    }

    // language
    if (browseParams.language) {
        params.set("language", browseParams.language);
    }

    // certifications (array)
    if (browseParams.certifications && browseParams.certifications.length > 0) {
        params.set("certifications", browseParams.certifications.join(","));
    }

    return params.toString();
}

function readChoices(value: string | null, options: { value: string }[]) {
    return [
        ...new Set(
            value
                ?.split(",")
                .filter(
                    (entry) =>
                        entry &&
                        options.some((option) => option.value === entry),
                ),
        ),
    ];
}

function readYear(value: string | null): number | undefined {
    return value && /^\d{4}$/.test(value) ? Number(value) : undefined;
}

function readRating(value: string | null): number | undefined {
    if (!value || !/^(\d+(\.\d*)?|\.\d+)$/.test(value)) return undefined;

    // use the hundredths digit to round without a floating-point midpoint
    const [whole, fraction = ""] = value.split(".");
    const tenths = Number(whole) * 10 + Number(fraction[0] ?? 0);
    return (tenths + (Number(fraction[1] ?? 0) >= 5 ? 1 : 0)) / 10;
}

function readRange(
    from: number | undefined,
    to: number | undefined,
    lowest: number,
    fromLimit: number,
    toLimit: number,
): [string, string] {
    if (from !== undefined && to !== undefined && from > to) {
        [from, to] = [to, from];
    }
    return [
        from !== undefined && from >= lowest && from <= fromLimit
            ? String(from)
            : "",
        to !== undefined && to >= lowest && to <= toLimit ? String(to) : "",
    ];
}

/** read Explore filters and check whether the address already expresses those values */
export function readBrowseParams(search: string): {
    browseParams: BrowseParams;
    isExact: boolean;
} {
    const params = new URLSearchParams(search);
    const years = filterYears();
    const [minYear, maxYear] = readRange(
        readYear(params.get("minYear")),
        readYear(params.get("maxYear")),
        years.first,
        years.current,
        years.last,
    );
    const [minRating, maxRating] = readRange(
        readRating(params.get("minRating")),
        readRating(params.get("maxRating")),
        filterRatings.lowest,
        filterRatings.highest,
        filterRatings.highest,
    );
    const language = params.get("language");
    const sortBy = params.get("sortBy");
    const browseParams: BrowseParams = {
        genres: readChoices(params.get("genres"), genreOptions).map(Number),
        certifications: readChoices(
            params.get("certifications"),
            certificationOptions,
        ),
        language:
            languageOptions.find((option) => option.value === language)
                ?.value ?? "",
        sortBy:
            sortOptions.find((option) => option.value === sortBy)?.value ??
            DEFAULT_SORT,
        minYear,
        maxYear,
        minRating,
        maxRating,
    };
    const canonical = new URLSearchParams(generateBrowseUrl(browseParams));
    const isExact = BROWSE_PARAM_KEYS.every((key) => {
        const values = params.getAll(key);
        const expected = canonical.get(key);
        return expected === null
            ? values.length === 0
            : values.length === 1 && values[0] === expected;
    });
    return { browseParams, isExact };
}
