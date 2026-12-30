import { expectWaitingPicture, loadPicture } from "@tests/helpers/picture";
import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@tests/helpers/test-renderer";
import { resolveTokenStyle, styleSystem } from "@tests/helpers/theme-styles";
import { MovieSuggestionRow } from "../MovieSuggestionRow";

const film = {
  tmdbId: 1,
  title: "Alien",
  year: "1979",
  posterPath: "/alien.jpg",
};

function expectThumbnailSize(thumbnail: Element) {
  for (const [property, token] of [
    ["width", "var(--chakra-sizes-8)"],
    ["height", "var(--chakra-sizes-12)"],
  ] as const) {
    const expected = resolveTokenStyle(thumbnail, property, token);
    expect(expected).toMatch(/^\d+(?:\.\d+)?(?:rem|px)$/);
    expect(getComputedStyle(thumbnail).getPropertyValue(property)).toBe(
      expected,
    );
  }
}

/** the lettering is drawn from a definition, which shows nothing by itself */
function expectLettering(placeholder: HTMLElement) {
  expect(placeholder).toBeVisible();
  // eslint-disable-next-line testing-library/no-node-access
  const lettering = placeholder.querySelector("defs > svg")?.id;
  expect(lettering).toBeTruthy();
  // eslint-disable-next-line testing-library/no-node-access
  expect(placeholder.querySelector("use")).toHaveAttribute(
    "href",
    `#${lettering}`,
  );
}

it("shows the film title, its year in parentheses and a small poster outside a combobox", () => {
  render(<MovieSuggestionRow film={film} />, { system: styleSystem });
  expect(screen.getByText("Alien")).toBeVisible();
  expect(screen.getByText("(1979)")).toBeVisible();
  expect(screen.getByText("Alien")).toHaveTextContent(/^Alien \(1979\)$/);
  const poster = screen.getByRole("presentation");
  const box = expectWaitingPicture(poster);
  loadPicture(poster);
  expect(poster).toBeVisible();
  expect(poster).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w92/alien.jpg",
  );
  expectThumbnailSize(box);
});

it("shows a poster-sized placeholder and the film's text when the poster is missing", () => {
  render(<MovieSuggestionRow film={{ ...film, posterPath: null }} />, {
    system: styleSystem,
  });
  const placeholder = screen.getByRole("img", { name: "Poster unavailable" });
  expectLettering(placeholder);
  expectThumbnailSize(placeholder);
  expect(screen.getByText("Alien")).toBeVisible();
  expect(screen.getByText("(1979)")).toBeVisible();
  expect(screen.queryByRole("presentation")).not.toBeInTheDocument();
});

it("shows directors after the year, at most two then et al., and nothing extra without them", () => {
  const { rerender } = render(
    <MovieSuggestionRow
      film={{ ...film, directors: ["Ridley Scott", "James Cameron"] }}
    />,
    { system: styleSystem },
  );
  expect(screen.getByText("Ridley Scott, James Cameron")).toBeVisible();
  expect(screen.getByText("Alien")).toHaveTextContent(
    /^Alien \(1979\) Ridley Scott, James Cameron$/,
  );
  rerender(
    <MovieSuggestionRow
      film={{
        ...film,
        directors: ["Ridley Scott", "James Cameron", "David Fincher"],
      }}
    />,
  );
  expect(screen.getByText("Ridley Scott, James Cameron, et al.")).toBeVisible();
  expect(screen.queryByText(/David Fincher/)).not.toBeInTheDocument();
  rerender(<MovieSuggestionRow film={{ ...film, directors: [] }} />);
  expect(screen.getByText("Alien")).toHaveTextContent(/^Alien \(1979\)$/);
  expect(
    screen.queryByText("Ridley Scott, James Cameron"),
  ).not.toBeInTheDocument();
});

it("shows only the title when the film has no year", () => {
  render(
    <MovieSuggestionRow
      film={{ ...film, year: null, directors: ["Ridley Scott"] }}
    />,
    {
      system: styleSystem,
    },
  );
  expect(screen.getByText("Alien")).toHaveTextContent(/^Alien$/);
  expect(screen.queryByText(/\(/)).not.toBeInTheDocument();
});

it("keeps the thumbnail size and shows the missing poster when the request fails", () => {
  render(<MovieSuggestionRow film={film} />, { system: styleSystem });
  fireEvent.error(screen.getByAltText(""));
  const placeholder = screen.getByRole("img", { name: "Poster unavailable" });
  expectThumbnailSize(placeholder);
  expectLettering(placeholder);
  expect(screen.queryByAltText("")).not.toBeInTheDocument();
});
