import { afterEach, beforeEach, vi } from "vitest";
import { act } from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import {
    createMockMovieListItem,
    createMockUserMovieData,
} from "@tests/mocks/movieData";
import { priorityToaster, toaster } from "@/components/core/chakra/toaster";
import { setAuthTokens } from "@/utilities/tokenUtils";

export const movie = (id: number, { saved = true, nextUp = false } = {}) =>
    createMockMovieListItem({
        tmdb_id: id,
        title: `Film ${id}`,
        backdrop_path: null,
        user_movie_data: createMockUserMovieData({
            tmdb_id: id,
            user_on_watchlist: saved,
            user_next_up: nextUp,
        }),
    });

export function prepareWatchlistTests() {
    beforeEach(() => {
        clearBrowserAuth();
        authHandlers();
        setAuthTokens(token());
        vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
            matches: query === "(hover: hover)",
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        });
    });
    afterEach(() =>
        act(() => {
            toaster.remove();
            priorityToaster.remove();
        }),
    );
}
