import type { SortOption } from "@/types/browseTypes";

// master genre map for DRYness
const GENRE_MAP = {
    "28": "Action",
    "12": "Adventure",
    "16": "Animation",
    "35": "Comedy",
    "80": "Crime",
    "99": "Documentary",
    "18": "Drama",
    "10751": "Family",
    "14": "Fantasy",
    "36": "History",
    "27": "Horror",
    "10402": "Music",
    "9648": "Mystery",
    "10749": "Romance",
    "878": "Science Fiction",
    "10770": "TV Movie",
    "53": "Thriller",
    "10752": "War",
    "37": "Western",
};

export const genreOptions = [
    { value: "", label: "Any" },
    ...Object.entries(GENRE_MAP)
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
];

// only dates go both ways. least popular or lowest rated first would start with films that no one follows or has rated, and
// Z to A with films in other scripts that are listed under the wrong language
export const sortOptions: SortOption[] = [
    { value: "popularity.desc", label: "Most Popular" },
    { value: "vote_average.desc", label: "Highest Rated" },
    { value: "release_date.desc", label: "Newest" },
    { value: "release_date.asc", label: "Oldest" },
    { value: "original_title.asc", label: "Alphabetical" },
];

// US MPAA certification options for content rating filter
// ordered from most permissive to most restrictive
// NR (Not Rated) first since it's the fallback for uncertified content
export const certificationOptions = [
    { value: "NR", label: "NR" },
    { value: "G", label: "G" },
    { value: "PG", label: "PG" },
    { value: "PG-13", label: "PG-13" },
    { value: "R", label: "R" },
    { value: "NC-17", label: "NC-17" },
];

// language options - ordered by TMDB film count (as of 2024)
// ISO 639-1 codes used by TMDB's with_original_language parameter
// source: https://www.themoviedb.org/movie (discovery page language filter)
export const languageOptions = [
    { value: "", label: "Any" },
    { value: "en", label: "English" },
    { value: "fr", label: "French" },
    { value: "es", label: "Spanish" },
    { value: "ja", label: "Japanese" },
    { value: "de", label: "German" },
    { value: "pt", label: "Portuguese" },
    { value: "zh", label: "Chinese" },
    { value: "it", label: "Italian" },
    { value: "ru", label: "Russian" },
    { value: "ko", label: "Korean" },
    { value: "cs", label: "Czech" },
    { value: "ar", label: "Arabic" },
    { value: "nl", label: "Dutch" },
    { value: "sv", label: "Swedish" },
    { value: "hi", label: "Hindi" },
    { value: "tr", label: "Turkish" },
    { value: "pl", label: "Polish" },
    { value: "tl", label: "Tagalog" },
    { value: "yue", label: "Cantonese" },
    { value: "id", label: "Indonesian" },
    { value: "da", label: "Danish" },
    { value: "el", label: "Greek" },
    { value: "fa", label: "Persian" },
];
