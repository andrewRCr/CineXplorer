import { onlineManager } from "@tanstack/react-query";
import { expect, it, onTestFinished } from "vitest";
import { http, HttpResponse } from "msw/http";
import { act, screen, waitFor } from "@testing-library/react";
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
  [404, "Film not found"],
  [503, "Couldn't load this film."],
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
  [503, "Couldn't load this film."],
  [404, "The film you're looking for doesn't exist or has been removed."],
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
    expect(document.title).toBe("Film | CineXplorer");
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    const backLink = screen.getByRole("link", { name: "Back to Results" });
    // eslint-disable-next-line testing-library/no-node-access
    const pageContainer = backLink.closest(".chakra-container");
    expect(pageContainer).not.toBeNull();
    // eslint-disable-next-line testing-library/no-node-access
    const spinner = pageContainer?.querySelector(".chakra-spinner");
    expect(spinner).toBeNull();
    await waitFor(
      () => {
        // eslint-disable-next-line testing-library/no-node-access
        expect(pageContainer?.querySelector(".chakra-spinner")).toBeVisible();
      },
      { timeout: 3000 },
    );
  } finally {
    held.release();
  }
  expect(
    await screen.findByRole("heading", { name: "Fight Club" }),
  ).toBeVisible();
});

it.each(["no-such-number", "0x1", "1e2", "-1", "90071992547409930"])(
  "says the film isn't there without making a read for the ID %s",
  async (id) => {
    let reads = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/:id`, () => {
        reads++;
        return HttpResponse.json(movie);
      }),
    );
    renderWithRoute(ROUTES.MOVIE_DETAIL, <MovieDetail />, {
      initialRoute: `/movie/${id}`,
    });
    expect(
      await screen.findByRole("heading", { name: "Film not found", level: 1 }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(document.title).toBe("Film not found | CineXplorer");
    expect(reads).toBe(0);
  },
);

it("keeps waiting for the film offline and shows it after reconnecting", async () => {
  onlineManager.setOnline(false);
  onTestFinished(() => onlineManager.setOnline(true));
  server.use(http.get(url, () => HttpResponse.json(movie)));
  renderDetail();
  const backLink = screen.getByRole("link", { name: "Back to Results" });
  // eslint-disable-next-line testing-library/no-node-access
  const page = backLink.closest(".chakra-container");
  // eslint-disable-next-line testing-library/no-node-access
  expect(page?.querySelector(".chakra-spinner")).toBeNull();
  await waitFor(
    () => {
      // eslint-disable-next-line testing-library/no-node-access
      expect(page?.querySelector(".chakra-spinner")).toBeVisible();
    },
    { timeout: 3000 },
  );
  expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  act(() => onlineManager.setOnline(true));
  expect(
    await screen.findByRole("heading", { name: movie.title }),
  ).toBeVisible();
});
