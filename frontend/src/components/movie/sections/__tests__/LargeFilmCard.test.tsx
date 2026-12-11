import { Box } from "@chakra-ui/react";
import { escapeRegExp } from "lodash";
import { it, expect } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { LargeFilmCard } from "@/components/movie/sections/LargeFilmCard";
import {
  createMockMovieListItem,
  createMockUserMovieData,
} from "@tests/mocks/movieData";

it.each([
  { nextUp: true, label: "Next up on your watchlist" },
  { nextUp: false, label: "On your watchlist" },
])("shows one link and the $label panel", ({ nextUp, label }) => {
  const title = "Lawrence of Arabia";
  const overview = "An officer crosses the desert.";
  render(
    <>
      <Box data-testid="foreground" color="foreground" />
      <Box data-testid="on-muted" color="on-muted" />
      <LargeFilmCard
        artworkPath="/still.jpg"
        onArtworkError={() => {}}
        film={createMockMovieListItem({
          tmdb_id: 947,
          title,
          release_date: "1962-12-11",
          backdrop_path: "/still.jpg",
          runtime: 222,
          genre_ids: [18, 12],
          overview,
          user_movie_data: createMockUserMovieData({
            tmdb_id: 947,
            user_on_watchlist: true,
            user_next_up: nextUp,
          }),
        })}
      />
    </>,
  );

  const link = screen.getByRole("link", {
    name: new RegExp(`(?:^|\\s)${escapeRegExp(title)}(?:\\s|$)`),
  });
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(link).toHaveAttribute("href", "/movie/947?from=home");
  expect(within(link).queryByRole("img")).not.toBeInTheDocument();
  expect(within(link).queryByRole("button")).not.toBeInTheDocument();

  const heading = within(link).getByRole("heading", { level: 3, name: title });
  const description = within(link).getByText(overview);
  const tag = within(link).getByText(label);
  const facts = within(link).getByText("1962 · 222 min · Drama · Adventure");
  for (const [before, after] of [
    [tag, heading],
    [heading, facts],
    [facts, description],
  ] as const) {
    expect(before.compareDocumentPosition(after)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  }
  for (const [token, elements] of [
    ["foreground", [heading, description]],
    ["on-muted", [tag, facts]],
  ] as const) {
    const color = getComputedStyle(screen.getByTestId(token)).color;
    expect(color).toMatch(/^rgba?\(/);
    for (const element of elements) {
      expect(getComputedStyle(element).color).toBe(color);
    }
  }
});

it("joins the available facts without gaps for missing facts", () => {
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({
        backdrop_path: "/still.jpg",
        release_date: null,
        runtime: null,
        genre_ids: [9999, 18, 12],
        overview: null,
      })}
    />,
  );
  const link = screen.getByRole("link", { name: /(?:^|\s)Test Movie(?:\s|$)/ });
  expect(link).toHaveTextContent(
    /^On your watchlistTest MovieDrama · Adventure$/,
  );
});

it("names the link with the whole of a title too long for the panel", () => {
  const title = "The story of a journey beyond the mountains and back "
    .repeat(4)
    .trim();
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({ title, backdrop_path: "/still.jpg" })}
    />,
  );
  expect(screen.getByRole("link")).toHaveAccessibleName(
    new RegExp(`(?:^|\\s)${escapeRegExp(title)}(?:\\s|$)`),
  );
  expect(screen.getByRole("heading", { name: title })).toHaveTextContent(title);
});
