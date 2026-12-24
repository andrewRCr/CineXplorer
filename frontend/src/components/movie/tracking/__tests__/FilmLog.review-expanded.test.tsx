import { expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { render, screen } from "@tests/helpers/test-renderer";
import {
  createMockMovieDetail,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { FilmLog } from "../FilmLog";

it("reports whether a long review is expanded as the reader toggles it", async () => {
  clearBrowserAuth();
  authHandlers();
  setAuthTokens(token());
  const movie = createMockMovieDetail({ tmdb_id: 550 });
  const review =
    "The film makes room for its quieter moments. ".repeat(8) +
    "The final scene brings them together.";
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/${movie.tmdb_id}/entries`, () =>
      HttpResponse.json({
        record: createMockUserMovieData({
          tmdb_id: movie.tmdb_id,
          has_entries: true,
        }),
        entries: [
          {
            id: 8,
            tmdb_id: movie.tmdb_id,
            watched_on: "2026-11-14",
            rating: null,
            review,
            rewatch: false,
          },
        ],
      }),
    ),
  );
  const user = userEvent.setup();
  render(
    <AuthContextProvider>
      <EntryDialogHost>
        <FilmLog movie={movie} fallbackFocus={() => null} />
      </EntryDialogHost>
    </AuthContextProvider>,
  );

  const collapsed = await screen.findByRole("button", { name: "Read more" });
  expect(collapsed).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText(review)).not.toBeInTheDocument();

  await user.click(collapsed);
  const expanded = screen.getByRole("button", { name: "Show less" });
  expect(expanded).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText(review)).toBeVisible();

  await user.click(expanded);
  expect(screen.getByRole("button", { name: "Read more" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  expect(screen.queryByText(review)).not.toBeInTheDocument();
});
