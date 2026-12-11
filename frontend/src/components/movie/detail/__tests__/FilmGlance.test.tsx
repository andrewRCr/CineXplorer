import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { FilmGlance } from "@/components/movie/detail/FilmGlance";
import { filmCredits } from "@/components/movie/detail/filmCredits";

const cast = [
  { id: 1, name: "First Actor" },
  { id: 2, name: "Second Actor" },
  { id: 3, name: "Third Actor" },
  { id: 4, name: "Fourth Actor" },
];
const directors = [
  { id: 5, name: "First Director", job: "Director" },
  { id: 6, name: "Second Director", job: "Director" },
  { id: 7, name: "Third Director", job: "Director" },
] as const;
const writers = [
  { id: 8, name: "First Writer", job: "Writer" },
  { id: 9, name: "Second Writer", job: "Screenplay" },
  { id: 10, name: "Third Writer", job: "Writer" },
] as const;
const fullCredits = filmCredits(cast, [...directors, ...writers]);
const emptyCredits = filmCredits([], []);
const linkName = (name: string) => `${name}, opens TMDB in a new tab`;
// a name in the wide row is a box of its own, so it can be shortened, and its computed name puts a space before the
// comma
const rowLinkName = (name: string) => `${name} , opens TMDB in a new tab`;

it("uses singular labels for one person in each group", () => {
  const credits = filmCredits(cast.slice(0, 1), [directors[0], writers[0]]);
  render(<FilmGlance credits={credits} wide />);

  expect(screen.getAllByRole("term")).toEqual(
    ["Director", "Writer", "Star"].map((label) => screen.getByText(label)),
  );
});

it("lists directors, writers and stars in order and counts only extra crew", () => {
  render(<FilmGlance credits={fullCredits} wide />);

  expect(screen.getAllByRole("term")).toEqual(
    ["Directors", "Writers", "Stars"].map((label) => screen.getByText(label)),
  );
  const definitions = screen.getAllByRole("definition");
  expect(definitions).toHaveLength(3);
  for (const [index, definition] of definitions.entries()) {
    const people =
      index === 0
        ? directors.slice(0, 2)
        : index === 1
          ? writers.slice(0, 2)
          : cast.slice(0, 3);
    const group = within(definition);
    expect(group.getAllByRole("link")).toHaveLength(people.length);
    for (const { name } of people) {
      expect(
        group.getByRole("link", { name: rowLinkName(name) }),
      ).toBeVisible();
    }
    const names = people.map(({ name }) => linkName(name)).join(", ");
    expect(definition).toHaveTextContent(index < 2 ? `${names} +1` : names);
    if (index === 2) {
      expect(group.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
    } else {
      expect(group.getByText("+1")).toBeVisible();
    }
  }
});

it.each([
  ["directors", filmCredits(cast, writers), ["Writers", "Stars"]],
  ["writers", filmCredits(cast, directors), ["Directors", "Stars"]],
  [
    "stars",
    filmCredits([], [...directors, ...writers]),
    ["Directors", "Writers"],
  ],
] as const)("omits the %s group when it has no names", (_, credits, labels) => {
  render(<FilmGlance credits={credits} wide />);

  expect(screen.getAllByRole("term")).toEqual(
    labels.map((label) => screen.getByText(label)),
  );
  expect(screen.getAllByRole("definition")).toHaveLength(labels.length);
});

it("removes the row when every group is empty", () => {
  const { rerender } = render(<FilmGlance credits={fullCredits} wide />);
  expect(screen.getByText("Directors")).toBeVisible();

  rerender(<FilmGlance credits={emptyCredits} wide />);

  // eslint-disable-next-line testing-library/no-node-access
  expect(document.body.querySelector("dl")).not.toBeInTheDocument();
});

it("shows only the first two directors and the count in the narrow layout", () => {
  render(<FilmGlance credits={fullCredits} wide={false} />);

  const line = screen.getByRole("paragraph");
  const [first, second] = directors;
  expect(line).toHaveTextContent(
    `Directed by ${linkName(first.name)}, ${linkName(second.name)} +1`,
  );
  expect(within(line).getAllByRole("link")).toHaveLength(2);
  for (const { name } of [first, second]) {
    expect(
      within(line).getByRole("link", { name: linkName(name) }),
    ).toBeVisible();
  }
  expect(screen.queryByRole("term")).not.toBeInTheDocument();
});

it("removes the narrow line when there are no directors", () => {
  const { rerender } = render(
    <FilmGlance credits={fullCredits} wide={false} />,
  );
  expect(screen.getByRole("paragraph")).toBeVisible();

  rerender(<FilmGlance credits={filmCredits(cast, writers)} wide={false} />);

  expect(screen.queryByRole("paragraph")).not.toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
