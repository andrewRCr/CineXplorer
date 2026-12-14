import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { PersonName } from "@/components/movie/detail/PersonName";

const person = { id: 287, name: "Brad Pitt", profilePath: null };

it("shows the person's name as plain text", () => {
  render(<PersonName person={person} />);

  expect(screen.getByText(person.name, { exact: true })).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("has no external-link mark or announcement", () => {
  render(
    <div role="group" aria-label="Credit">
      <PersonName person={person} />
    </div>,
  );

  const credit = screen.getByRole("group", { name: "Credit" });
  // eslint-disable-next-line testing-library/no-node-access
  const mark = credit.querySelector("svg");
  expect(mark).not.toBeInTheDocument();
  expect(
    within(credit).queryByText(/opens TMDB in a new tab/),
  ).not.toBeInTheDocument();
});

it("shows custom text when supplied", () => {
  render(<PersonName person={person}>Brad</PersonName>);

  expect(screen.getByText("Brad", { exact: true })).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("skips the name when tabbing", async () => {
  const user = userEvent.setup();
  render(
    <>
      <PersonName person={person} />
      <button>Continue</button>
    </>,
  );

  await user.tab();
  expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
});
