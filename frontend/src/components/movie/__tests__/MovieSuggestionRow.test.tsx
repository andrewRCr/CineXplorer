import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { MovieSuggestionRow } from "../MovieSuggestionRow";

const film = {
  tmdbId: 1,
  title: "Alien",
  year: "1979",
  posterPath: "/alien.jpg",
};

it("shows the film title, year and small poster outside a combobox", () => {
  render(<MovieSuggestionRow film={film} />);
  expect(screen.getByText("Alien")).toBeVisible();
  expect(screen.getByText("1979")).toBeVisible();
  expect(screen.getByRole("presentation")).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w92/alien.jpg",
  );
});

it("shows a placeholder and the film's text when the poster is missing", () => {
  render(<MovieSuggestionRow film={{ ...film, posterPath: null }} />);
  expect(screen.getByRole("img", { name: "Poster unavailable" })).toBeVisible();
  expect(screen.getByText("Alien")).toBeVisible();
  expect(screen.getByText("1979")).toBeVisible();
  expect(screen.queryByRole("presentation")).not.toBeInTheDocument();
});
