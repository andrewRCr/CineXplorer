import { beforeEach, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { styleSystem } from "@tests/helpers/theme-styles";
import { server } from "@tests/mocks/server";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";

beforeEach(() => {
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () =>
      HttpResponse.json(
        createMockMovieDetail({
          tmdb_id: 550,
          title: "A themed movie",
          production_companies: [
            {
              id: 1,
              name: "Example Studio",
              logo_path: null,
              origin_country: "US",
            },
          ],
        }),
      ),
    ),
  );
});

async function renderDetail() {
  renderWithRoute("/movie/:id", <MovieDetail />, {
    initialRoute: "/movie/550",
    system: styleSystem,
  });
  await screen.findByRole("heading", { name: "A themed movie" });
}

it("draws company tags without a palette inset ring", async () => {
  await renderDetail();
  // the tag label's enclosing root owns the recipe's box shadow
  // eslint-disable-next-line testing-library/no-node-access
  const tag = screen.getByText("Example Studio").parentElement;
  if (!tag) throw new Error("Tag label must have a root");
  expect(getComputedStyle(tag).boxShadow).toBe("none");
});
