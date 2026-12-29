import { vi } from "vitest";
import { mockPaginatedResponse, mockGenres } from "./movieData";

// mock fetch function
export const mockFetch = vi.fn();

// common API response helpers
export const createMockApiResponse = <T>(data: T, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue({ data }),
    text: vi.fn().mockResolvedValue(JSON.stringify({ data })),
});

// mock movie service functions
export const mockMovieService = {
    fetchNowPlaying: vi
        .fn()
        .mockResolvedValue(createMockApiResponse(mockPaginatedResponse)),
    fetchUpcoming: vi
        .fn()
        .mockResolvedValue(createMockApiResponse(mockPaginatedResponse)),
    fetchTopRated: vi
        .fn()
        .mockResolvedValue(createMockApiResponse(mockPaginatedResponse)),
    fetchPopular: vi
        .fn()
        .mockResolvedValue(createMockApiResponse(mockPaginatedResponse)),
    fetchSearchResults: vi
        .fn()
        .mockResolvedValue(createMockApiResponse(mockPaginatedResponse)),
    fetchMovieDetails: vi.fn().mockResolvedValue(
        createMockApiResponse({
            id: 1,
            title: "Test Movie Details",
            overview: "Detailed test movie",
            // add more detail fields as needed
        }),
    ),
    fetchGenres: vi
        .fn()
        .mockResolvedValue(createMockApiResponse({ genres: mockGenres })),
};

// mock router hooks
export const mockUseLocation = {
    pathname: "/popular",
    search: "",
    hash: "",
    state: null,
    key: "default",
};

export const mockUseNavigate = vi.fn();

// reset all mocks helper
export const resetAllMocks = () => {
    vi.clearAllMocks();
    Object.values(mockMovieService).forEach((mock) => mock.mockClear());
};
