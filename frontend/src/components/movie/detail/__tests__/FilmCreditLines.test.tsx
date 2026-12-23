import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import {
  FilmCreditLine,
  FilmCreditsBand,
} from "@/components/movie/detail/FilmCreditLines";
import {
  directorsAndWritersMatch,
  filmCredits,
  type FilmCredits,
} from "@/components/movie/detail/filmCredits";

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
const bandName = { name: "Film credits" };

function creditsView(credits: FilmCredits, wide = true) {
  const merged = directorsAndWritersMatch(credits);
  return (
    <>
      <FilmCreditLine
        directors={credits.directors}
        merged={merged}
        fitNames={wide}
      />
      {wide && (
        <FilmCreditsBand
          writers={credits.writers}
          stars={credits.stars}
          merged={merged}
        />
      )}
    </>
  );
}

function expectLine(
  line: HTMLElement | undefined,
  label: string,
  names: string[],
  more = 0,
) {
  if (!line) throw new Error(`Missing "${label}" credit line`);
  const content = within(line);
  expect(content.getByText(label, { exact: true })).toBeVisible();
  expect(content.getAllByRole("link")).toHaveLength(names.length);
  for (const name of names) {
    const credit = [...cast, ...directors, ...writers].find(
      (credit) => credit.name === name,
    );
    const link = content.getByRole("link", { name });
    expect(link).toBeVisible();
    expect(link).toHaveAttribute("href", `/person/${credit?.id}`);
    expect(link.textContent).toBe(name);
  }
  expect(line).toHaveTextContent(
    `${label} ${names.join(", ")}${more ? ` +${more}` : ""}`,
  );
  if (more) {
    expect(content.getByText(`+${more}`, { exact: true })).toBeVisible();
  } else {
    expect(content.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
  }
}

it.each([false, true])(
  "names two directors and counts the rest with fitting %s",
  (wide) => {
    render(creditsView(fullCredits, wide));

    expectLine(
      screen.getAllByRole("paragraph")[0],
      "Directed by",
      ["First Director", "Second Director"],
      1,
    );
  },
);

it("names two writers and three stars in order and counts only extra writers", () => {
  render(creditsView(fullCredits));

  const lines = within(screen.getByRole("region", bandName)).getAllByRole(
    "paragraph",
  );
  expect(lines).toHaveLength(2);
  expectLine(lines[0], "Written by", ["First Writer", "Second Writer"], 1);
  expectLine(lines[1], "Starring", [
    "First Actor",
    "Second Actor",
    "Third Actor",
  ]);
});

it.each([1, 2])(
  "merges %s matching director and writer credits by ID at both widths",
  (count) => {
    const people = directors.slice(0, count);
    const writingCredits = people
      .map((person) => ({
        ...person,
        name: person.name.replace("Director", "Writer"),
        job: "Screenplay",
      }))
      .reverse();
    const credits = filmCredits(cast, [...people, ...writingCredits]);
    const { rerender } = render(creditsView(credits, false));
    const names = people.map(({ name }) => name);

    expectLine(screen.getByRole("paragraph"), "Written and directed by", names);
    rerender(creditsView(credits));
    expectLine(
      screen.getAllByRole("paragraph")[0],
      "Written and directed by",
      names,
    );
    const band = within(screen.getByRole("region", bandName));
    expectLine(band.getByRole("paragraph"), "Starring", [
      "First Actor",
      "Second Actor",
      "Third Actor",
    ]);
  },
);

it.each([
  [
    "a matching name with a different ID",
    [directors[0]],
    [{ ...directors[0], id: 20, job: "Writer" }],
  ],
  [
    "a longer writer list",
    directors.slice(0, 2),
    directors.map((person) => ({ ...person, job: "Writer" })),
  ],
  [
    "a longer director list",
    directors,
    directors.slice(0, 2).map((person) => ({ ...person, job: "Writer" })),
  ],
  [
    "more than two shared people",
    directors,
    directors.map((person) => ({ ...person, job: "Writer" })),
  ],
  [
    "a different number of named people",
    directors.slice(0, 1),
    directors.slice(0, 2).map((person) => ({ ...person, job: "Writer" })),
  ],
] as const)("keeps separate labels for %s", (_, directing, writing) => {
  render(creditsView(filmCredits([], [...directing, ...writing])));

  expect(screen.getByText("Directed by", { exact: true })).toBeVisible();
  expect(screen.getByText("Written by", { exact: true })).toBeVisible();
});

it("omits each empty line and omits the band when nobody remains in it", () => {
  const { rerender } = render(creditsView(filmCredits([], [writers[0]])));
  const band = screen.getByRole("region", bandName);
  expectLine(within(band).getByRole("paragraph"), "Written by", [
    "First Writer",
  ]);
  expect(screen.getAllByRole("paragraph")).toHaveLength(1);

  rerender(creditsView(filmCredits(cast.slice(0, 1), [])));
  expectLine(
    within(screen.getByRole("region", bandName)).getByRole("paragraph"),
    "Starring",
    ["First Actor"],
  );
  expect(screen.getAllByRole("paragraph")).toHaveLength(1);

  rerender(creditsView(filmCredits([], [directors[0]])));
  expectLine(screen.getByRole("paragraph"), "Directed by", ["First Director"]);
  expect(screen.queryByRole("region", bandName)).not.toBeInTheDocument();

  rerender(
    creditsView(
      filmCredits([], [directors[0], { ...directors[0], job: "Writer" }]),
    ),
  );
  expectLine(screen.getByRole("paragraph"), "Written and directed by", [
    "First Director",
  ]);
  expect(screen.queryByRole("region", bandName)).not.toBeInTheDocument();

  rerender(creditsView(filmCredits([], [])));
  expect(screen.queryByRole("paragraph")).not.toBeInTheDocument();
  expect(screen.queryByRole("region", bandName)).not.toBeInTheDocument();
});
