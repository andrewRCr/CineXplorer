import { expect, it } from "vitest";
import { http, HttpResponse } from "msw/http";
import { screen } from "@testing-library/react";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import MovieDetail from "@/pages/movie/MovieDetail";

const url = `${apiBaseUrl}/movies/550`;
const movie = createMockMovieDetail({ tmdb_id: 550, title: "Fight Club" });
function renderDetail() {
  renderWithRoute(ROUTES.MOVIE_DETAIL, <MovieDetail />, {
    initialRoute: "/movie/550",
  });
}

it.each([
  [200, "Fight Club"],
  [404, "Movie Not Found"],
  [503, "Error Loading Movie"],
] as const)("shows one page heading after HTTP %s", async (status, title) => {
  server.use(
    http.get(url, () =>
      HttpResponse.json(status === 200 ? movie : { detail: "Unavailable" }, {
        status,
      }),
    ),
  );
  renderDetail();
  expect(
    await screen.findByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

it.each([
  [503, "Request failed with status code 503"],
  [404, "The movie you're looking for doesn't exist or has been removed."],
] as const)(
  "frames the back link and message after HTTP %s",
  async (status, message) => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({ detail: "Unavailable" }, { status }),
      ),
    );
    renderDetail();
    const stateMessage = await screen.findByText(message);
    const backLink = screen.getByRole("link", { name: "Back to Results" });
    // eslint-disable-next-line testing-library/no-node-access
    const pageContainer = backLink.closest(".chakra-container");
    expect(pageContainer).not.toBeNull();
    expect(pageContainer).toContainElement(stateMessage);
    expect(stateMessage).toBeVisible();
  },
);

it("frames the back link and spinner without a heading while the film loads", async () => {
  const held = gate();
  server.use(
    http.get(url, async () => {
      await held.wait;
      return HttpResponse.json(movie);
    }),
  );
  renderDetail();
  try {
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    const backLink = screen.getByRole("link", { name: "Back to Results" });
    // eslint-disable-next-line testing-library/no-node-access
    const pageContainer = backLink.closest(".chakra-container");
    expect(pageContainer).not.toBeNull();
    // eslint-disable-next-line testing-library/no-node-access
    const spinner = pageContainer?.querySelector(".chakra-spinner");
    expect(spinner).toBeVisible();
  } finally {
    held.release();
  }
  expect(
    await screen.findByRole("heading", { name: "Fight Club" }),
  ).toBeVisible();
});
