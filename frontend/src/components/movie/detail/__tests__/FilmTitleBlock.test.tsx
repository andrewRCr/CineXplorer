import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { FilmTitleBlock } from "@/components/movie/detail/FilmTitleBlock";
import type { MovieDetail } from "@/types/movie";

const film = createMockMovieDetail({
  title: "An adventure film",
  release_date: "1999-06-20",
  runtime: 124,
  vote_average: 6.8,
  vote_count: 4,
});

const score = "6.8 · 4 votes";
const genres = ["Action,", "Adventure"] as const;
const facts = ["1999", "2h 4m", "PG-13", ...genres, score];

it("renders the film title as the only level-one heading", () => {
  render(<FilmTitleBlock film={film} wide />);

  const title = screen.getByRole("heading", { level: 1, name: film.title });
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([title]);
});

it.each([
  {
    layout: "wide",
    wide: true,
    line: ["1999", "•", "2h 4m", "•", "PG-13", "•", ...genres, "•", score],
  },
  {
    layout: "narrow",
    wide: false,
    line: ["1999", "•", "2h 4m", "•", "PG-13", "•", score, ...genres],
  },
])(
  "orders the film facts and hides bullets in the $layout layout",
  ({ wide, line }) => {
    render(<FilmTitleBlock film={film} wide={wide} />);

    const bullets = screen.getAllByText("•");
    expect(bullets).toHaveLength(line.filter((text) => text === "•").length);
    for (const bullet of bullets) {
      expect(bullet).toHaveAttribute("aria-hidden", "true");
    }

    const elements = line.flatMap((text) =>
      text === "•" ? bullets.splice(0, 1) : [screen.getByText(text)],
    );
    let previous = screen.getByRole("heading", { level: 1, name: film.title });
    for (const element of elements) {
      expect(previous).toAppearBefore(element);
      previous = element;
    }
  },
);

it.each<{
  missing: string;
  overrides: Partial<MovieDetail>;
  omitted: readonly string[];
}>([
  { missing: "the year", overrides: { release_date: null }, omitted: ["1999"] },
  { missing: "the runtime", overrides: { runtime: null }, omitted: ["2h 4m"] },
  {
    missing: "the certificate",
    overrides: { us_certification: null },
    omitted: ["PG-13"],
  },
  { missing: "the genres", overrides: { genres: [] }, omitted: genres },
  { missing: "a zero runtime", overrides: { runtime: 0 }, omitted: ["2h 4m"] },
  {
    missing: "all facts except the score",
    overrides: {
      release_date: "",
      runtime: null,
      us_certification: null,
      genres: [],
    },
    omitted: facts.slice(0, -1),
  },
])("omits $missing and its separator", ({ overrides, omitted }) => {
  render(<FilmTitleBlock film={{ ...film, ...overrides }} wide />);

  const shown = facts.filter((fact) => !omitted.includes(fact));
  for (const fact of shown) {
    expect(screen.getByText(fact)).toBeVisible();
  }
  for (const fact of omitted) {
    expect(screen.queryByText(fact)).not.toBeInTheDocument();
  }
  expect(screen.queryByText(/^0h 0m$|^0$/)).not.toBeInTheDocument();
  const shownUnits = shown.includes(genres[0])
    ? shown.length - 1
    : shown.length;
  expect(screen.queryAllByText("•")).toHaveLength(shownUnits - 1);
});

it.each<{
  blank: string;
  overrides: Partial<MovieDetail>;
  shown: readonly string[];
  bullets: number;
  certificate: boolean;
}>([
  {
    blank: "a blank genre between two others",
    overrides: {
      genres: [
        { id: 18, name: "Drama" },
        { id: 99, name: "  " },
        { id: 53, name: "Thriller" },
      ],
    },
    shown: ["Drama,", "Thriller"],
    bullets: 4,
    certificate: true,
  },
  {
    blank: "a certificate of spaces",
    overrides: { us_certification: "  " },
    shown: genres,
    bullets: 3,
    certificate: false,
  },
  {
    blank: "every fact but the score",
    overrides: {
      release_date: "",
      runtime: null,
      us_certification: " ",
      genres: [{ id: 99, name: "" }],
    },
    shown: [],
    bullets: 0,
    certificate: false,
  },
])(
  "leaves out $blank with its separator, keeping the facts that have text",
  ({ overrides, shown, bullets, certificate }) => {
    render(<FilmTitleBlock film={{ ...film, ...overrides }} wide />);

    expect(screen.getByText(score)).toBeVisible();
    for (const text of shown) expect(screen.getByText(text)).toBeVisible();
    expect(screen.queryAllByText("•")).toHaveLength(bullets);
    // a blank genre would leave its comma alone
    expect(screen.queryByText(",")).not.toBeInTheDocument();
    expect(screen.queryAllByTitle(/^Rated/)).toHaveLength(certificate ? 1 : 0);
  },
);

it("shows an unrated score when the film has no votes", () => {
  render(
    <FilmTitleBlock film={{ ...film, vote_average: 0, vote_count: 0 }} wide />,
  );

  expect(screen.getByText("Not yet rated")).toBeVisible();
});

it("renders genres as plain text", () => {
  render(<FilmTitleBlock film={film} wide />);

  for (const genre of genres) {
    expect(screen.getByText(genre)).toBeVisible();
  }
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
