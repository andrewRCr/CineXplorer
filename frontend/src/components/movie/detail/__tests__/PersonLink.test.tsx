import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { PersonLink } from "@/components/movie/detail/PersonLink";

const person = { id: 287, name: "Brad Pitt", profilePath: null };

it("links the person's name to their TMDB page in a new tab", () => {
  render(<PersonLink person={person} />);

  const link = screen.getByRole("link", {
    name: "Brad Pitt, opens TMDB in a new tab",
  });
  expect(link).toHaveAttribute("href", "https://www.themoviedb.org/person/287");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  // eslint-disable-next-line testing-library/no-node-access
  const mark = link.querySelector("svg");
  expect(mark).toBeVisible();
  expect(mark).toHaveAttribute("aria-hidden", "true");
});

it("uses custom content as the link text when supplied", () => {
  render(<PersonLink person={person}>Read about Brad Pitt</PersonLink>);

  expect(
    screen.getByRole("link", {
      name: "Read about Brad Pitt, opens TMDB in a new tab",
    }),
  ).toHaveAttribute("href", "https://www.themoviedb.org/person/287");
});
