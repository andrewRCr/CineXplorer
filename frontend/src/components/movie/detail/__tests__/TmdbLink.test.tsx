import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { TmdbLink } from "@/components/movie/detail/TmdbLink";

it("opens the TMDB address in a new tab and announces it in the link name", () => {
  render(<TmdbLink path="/person/287">Brad Pitt</TmdbLink>);

  const link = screen.getByRole("link", {
    name: "Brad Pitt, opens TMDB in a new tab",
  });
  expect(link).toHaveAttribute("href", "https://www.themoviedb.org/person/287");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  // eslint-disable-next-line testing-library/no-node-access
  const mark = link.querySelector("svg");
  expect(mark).toHaveAttribute("aria-hidden", "true");
});
