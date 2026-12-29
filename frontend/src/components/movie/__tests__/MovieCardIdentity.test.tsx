import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import MovieCard from "@/components/movie/MovieCard";

it("opens the second film when a mounted card receives an otherwise identical film", () => {
  const film = createMockMovieListItem({ tmdb_id: 550, title: "Same title" });
  const view = render(<MovieCard movie={film} />);
  const card = screen.getByRole("article", { name: film.title });
  expect(within(card).getByRole("link")).toHaveAttribute("href", "/movie/550");

  view.rerender(<MovieCard movie={{ ...film, tmdb_id: 551 }} />);

  expect(within(card).getByRole("link")).toHaveAttribute("href", "/movie/551");
});
