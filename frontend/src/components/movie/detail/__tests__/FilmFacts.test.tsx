import { afterEach, expect, it, vi } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { FilmFacts } from "@/components/movie/detail/FilmFacts";
import type { MovieDetail } from "@/types/movie";

const languages = [
  { iso_639_1: "en", english_name: "English" },
  { iso_639_1: "xx", english_name: " " },
  { iso_639_1: "fr", english_name: "French" },
  { iso_639_1: "de", english_name: "German" },
  { iso_639_1: "es", english_name: "Spanish" },
  { iso_639_1: "it", english_name: "Italian" },
];
const studios = [
  { id: 1, name: "Universal Pictures" },
  { id: 2, name: "" },
  { id: 3, name: "Zanuck/Brown Productions" },
  { id: 4, name: "Example Films" },
  { id: 5, name: "Example Pictures" },
];
const movie = createMockMovieDetail({
  tmdb_id: 578,
  release_date: "1975-06-20",
  spoken_languages: languages,
  production_companies: studios,
});
const linkName = "More on TMDB, opens TMDB in a new tab";

afterEach(() => vi.unstubAllEnvs());

function expectFacts(facts: [string, string][]) {
  const terms = screen.getAllByRole("term");
  const definitions = screen.getAllByRole("definition");
  expect(terms).toHaveLength(facts.length);
  expect(definitions).toHaveLength(facts.length);
  const link = screen.getByRole("link", { name: linkName });
  facts.forEach(([label, value], index) => {
    const definition = definitions[index];
    if (!definition) throw new Error(`Missing definition for ${label}`);
    expect(terms[index]).toHaveProperty("textContent", label);
    expect(definition).toHaveProperty("textContent", value);
    expect(terms[index]).toAppearBefore(definition);
    expect(definition).toAppearBefore(terms[index + 1] ?? link);
  });
}

it("keeps the calendar day in a time zone behind UTC", () => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  render(<FilmFacts movie={movie} />);

  expect(screen.getAllByRole("definition")[0]).toHaveTextContent(
    "June 20, 1975",
  );
});

it("lists only three names per fact and counts the rest after omitting blanks", () => {
  render(<FilmFacts movie={movie} />);

  expectFacts([
    ["Released", "June 20, 1975"],
    ["Languages", "English, French, German +2"],
    [
      "Studios",
      "Universal Pictures, Zanuck/Brown Productions, Example Films +1",
    ],
  ]);
});

it("uses singular labels when only one name remains", () => {
  render(
    <FilmFacts
      movie={{
        ...movie,
        spoken_languages: languages.slice(0, 2),
        production_companies: studios.slice(0, 2),
      }}
    />,
  );

  expectFacts([
    ["Released", "June 20, 1975"],
    ["Language", "English"],
    ["Studio", "Universal Pictures"],
  ]);
});

it.each<{
  missing: string;
  overrides: Partial<MovieDetail>;
  facts: [string, string][];
}>([
  {
    missing: "release date",
    overrides: { release_date: null },
    facts: [
      ["Language", "English"],
      ["Studio", "Universal Pictures"],
    ],
  },
  {
    missing: "languages",
    overrides: { spoken_languages: languages.slice(1, 2) },
    facts: [
      ["Released", "June 20, 1975"],
      ["Studio", "Universal Pictures"],
    ],
  },
  {
    missing: "studios",
    overrides: { production_companies: studios.slice(1, 2) },
    facts: [
      ["Released", "June 20, 1975"],
      ["Language", "English"],
    ],
  },
])("omits the $missing and its label when empty", ({ overrides, facts }) => {
  render(
    <FilmFacts
      movie={{
        ...movie,
        spoken_languages: languages.slice(0, 1),
        production_companies: studios.slice(0, 1),
        ...overrides,
      }}
    />,
  );

  expectFacts(facts);
});

it("shows only the movie link when all facts are missing", () => {
  render(<FilmFacts movie={{ tmdb_id: movie.tmdb_id, title: movie.title }} />);

  const link = screen.getByRole("link", { name: linkName });
  expect(link).toHaveAttribute("href", "https://www.themoviedb.org/movie/578");
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(screen.queryByRole("term")).not.toBeInTheDocument();
  expect(screen.queryByRole("definition")).not.toBeInTheDocument();
});
