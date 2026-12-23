import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { PersonName } from "@/components/movie/detail/PersonName";

const person = { id: 287, name: "Brad Pitt", profilePath: null };

it("links the person's name to their page", () => {
  render(<PersonName person={person} />);

  expect(screen.getByRole("link", { name: person.name })).toHaveAttribute(
    "href",
    "/person/287",
  );
});

it("has no external-link mark or announcement", () => {
  render(<PersonName person={person} />);

  const link = screen.getByRole("link", { name: person.name });
  expect(link).not.toHaveAttribute("target");
  // eslint-disable-next-line testing-library/no-node-access
  expect(link.querySelector("svg")).not.toBeInTheDocument();
  expect(
    within(link).queryByText(/opens TMDB in a new tab/),
  ).not.toBeInTheDocument();
});

it("uses the text's color and a fine underline", () => {
  render(
    <div role="group" aria-label="Credit" style={{ color: "rgb(11, 22, 33)" }}>
      <PersonName person={person} />
    </div>,
  );

  const link = screen.getByRole("link", { name: person.name });
  expect(getComputedStyle(link).color).toBe("rgb(11, 22, 33)");
  expect(getComputedStyle(link).textDecoration).toContain("underline");
  expect(getComputedStyle(link).textDecorationThickness).toBe("1px");
});

it("uses custom text when supplied", () => {
  render(<PersonName person={person}>Brad</PersonName>);

  expect(screen.getByRole("link", { name: "Brad" })).toBeVisible();
});

it("keeps the collection query without the role or pagination", () => {
  renderWithRoute("/movie/:id", <PersonName person={person} />, {
    initialRoute:
      "/movie/12?from=search&query=lost%20world&role=cast&page=2&tmdb_page_start=3",
  });

  expect(screen.getByRole("link", { name: person.name })).toHaveAttribute(
    "href",
    "/person/287?from=search&query=lost%20world",
  );
});

it("reaches the name when tabbing", async () => {
  const user = userEvent.setup();
  render(
    <>
      <PersonName person={person} />
      <button>Continue</button>
    </>,
  );

  await user.tab();
  expect(screen.getByRole("link", { name: person.name })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
});
