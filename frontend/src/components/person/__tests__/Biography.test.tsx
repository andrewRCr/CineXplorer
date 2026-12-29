import {
  clearFilmOpening,
  readFilmOpening,
} from "@/components/navigation/filmOpeningNote";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PersonHeader } from "@/components/person/PersonHeader";
import { PersonPage } from "@/components/person/PersonPage";
import type { PersonDetail } from "@/types/movie";

const biography =
  "Ada Marlow made films about lighthouses.\n\nHer first film was shot on an island.";
const wikipedia = {
  article: "Ada Marlow (cinéaste)",
  license_version: "4.0",
} as const;
const profile = { ...person, biography, wikipedia };
const lineHeight = 24;
let scrollHeight: number;

beforeEach(() => {
  scrollHeight = 5 * lineHeight;
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    () => scrollHeight,
  );
  const getComputedStyle = window.getComputedStyle;
  vi.stubGlobal("getComputedStyle", (element: Element) => {
    const style = getComputedStyle(element);
    Object.defineProperty(style, "lineHeight", { value: `${lineHeight}px` });
    return style;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function readMore() {
  return screen.getByRole("button", { name: "Read more" });
}

function showLess() {
  return screen.getByRole("button", { name: "Show less" });
}

function externalLink(name: RegExp, href: string) {
  const link = screen.getByRole("link", { name });
  expect(link).toHaveAttribute("href", href);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  return link;
}

function tmdbLink() {
  return externalLink(
    /^More on TMDB, opens TMDB in a new tab$/,
    `https://www.themoviedb.org/person/${person.id}`,
  );
}

it("cuts the biography at four lines, then opens and cuts it with the same button", async () => {
  render(<PersonHeader person={profile} />);
  const user = userEvent.setup();
  const button = readMore();

  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).toHaveAttribute(
    "aria-controls",
    screen.getByText(/^Ada Marlow made/).id,
  );
  await user.click(button);
  expect(showLess()).toBe(button);
  expect(showLess()).toHaveAttribute("aria-expanded", "true");
  await user.click(showLess());
  expect(readMore()).toHaveAttribute("aria-expanded", "false");
});

it("leaves out the button when the biography fits in four lines", () => {
  scrollHeight = 4 * lineHeight;
  render(<PersonHeader person={profile} />);

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByText(/^Ada Marlow made/)).toBeVisible();
});

it("keeps line breaks in the biography", () => {
  render(<PersonHeader person={profile} />);

  const paragraph = screen.getByText(/^Ada Marlow made/);
  expect(paragraph.textContent).toBe(biography);
  expect(getComputedStyle(paragraph).whiteSpace).toBe("pre-wrap");
});

it("cuts the biography again when a different person's page opens", async () => {
  const { rerender } = render(<PersonHeader person={profile} />);
  await userEvent.setup().click(readMore());
  expect(showLess()).toHaveAttribute("aria-expanded", "true");

  rerender(
    <PersonHeader
      person={{
        ...profile,
        id: 711,
        name: "Leon Reed",
        biography: `Leon worked with Ada. ${biography}`,
      }}
    />,
  );

  expect(readMore()).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText(/^Leon worked with Ada/)).toBeVisible();
});

it("credits the named Wikipedia article and its license whether cut or whole", async () => {
  render(<PersonHeader person={profile} />);

  function expectCredit() {
    const article = externalLink(
      /^Wikipedia, opens the Wikipedia article in a new tab$/,
      "https://en.wikipedia.org/wiki/Ada%20Marlow%20(cin%C3%A9aste)",
    );
    const license = externalLink(
      /^CC BY-SA, opens the CC BY-SA 4\.0 license in a new tab$/,
      "https://creativecommons.org/licenses/by-sa/4.0/",
    );
    expect(screen.getByText(/^From /)).toHaveTextContent(
      "From Wikipedia, CC BY-SA",
    );
    const separator = screen.getByText("·");
    expect(article).toAppearBefore(license);
    expect(license).toAppearBefore(separator);
    expect(separator).toAppearBefore(tmdbLink());
  }

  expect(readMore()).toHaveAttribute("aria-expanded", "false");
  expectCredit();
  await userEvent.setup().click(readMore());
  expect(showLess()).toHaveAttribute("aria-expanded", "true");
  expectCredit();
});

it("links to the encoded Wikipedia search and version 3.0 license", () => {
  render(
    <PersonHeader
      person={{
        ...profile,
        name: "Ada & Loïc Marlow",
        wikipedia: { article: null, license_version: "3.0" },
      }}
    />,
  );

  externalLink(
    /^Wikipedia, opens Wikipedia search in a new tab$/,
    "https://en.wikipedia.org/w/index.php?search=Ada%20%26%20Lo%C3%AFc%20Marlow",
  );
  externalLink(
    /^CC BY-SA, opens the CC BY-SA 3\.0 license in a new tab$/,
    "https://creativecommons.org/licenses/by-sa/3.0/",
  );
});

it("leaves out the Wikipedia credit and separator when there is no credit", () => {
  render(<PersonHeader person={{ ...profile, wikipedia: null }} />);

  expect(
    screen.queryByRole("link", { name: /Wikipedia|CC BY-SA/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("·")).not.toBeInTheDocument();
  expect(tmdbLink()).toBeVisible();
});

it("shows only the TMDB link below the facts when the credited biography is empty", () => {
  render(<PersonHeader person={{ ...profile, biography: "" }} />);

  expect(
    screen.queryByRole("link", { name: /Wikipedia|CC BY-SA/ }),
  ).not.toBeInTheDocument();
  expect(screen.getAllByRole("link")).toEqual([tmdbLink()]);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.queryByText("·")).not.toBeInTheDocument();
  expect(screen.getByText(/^Died /)).toAppearBefore(tmdbLink());
});

describe("film titles in the text", () => {
  const film: PersonDetail["films"][number] = {
    ...createMockMovieListItem({
      tmdb_id: 42,
      title: "High Water",
      release_date: "2015-06-01",
      poster_path: "/high-water.jpg",
      backdrop_path: "/flood.jpg",
    }),
    roles: ["director"],
    characters: [],
    released: true,
  };
  const named = {
    ...person,
    biography: "She made High Water (2015).\n\nLow Tide (2012) came first.",
    films: [film],
  };
  const text = () => screen.getByText(/^She made/);
  const filmLink = () => within(text()).queryByRole("link");

  it("links a title only while the text is whole", async () => {
    const user = userEvent.setup();
    render(<PersonHeader person={named} />);

    expect(filmLink()).not.toBeInTheDocument();
    await user.click(readMore());
    expect(within(text()).getAllByRole("link")).toEqual([
      screen.getByRole("link", { name: film.title }),
    ]);
    expect(text().textContent).toBe(named.biography);
    await user.click(showLess());
    expect(filmLink()).not.toBeInTheDocument();
  });

  it("links a title in a short text, without the cut that would clip its focus ring", () => {
    const cut = (text: HTMLElement) =>
      getComputedStyle(text).getPropertyValue("-webkit-line-clamp");
    const { rerender } = render(<PersonHeader person={named} />);
    expect(cut(screen.getByText(new RegExp(film.title)))).toBe("4");

    scrollHeight = 2 * lineHeight;
    rerender(
      <PersonHeader
        person={{ ...named, biography: `${named.biography} She died there.` }}
      />,
    );
    expect(filmLink()).toHaveAccessibleName(film.title);
    // the paragraph around the link holds the rest of the text
    expect(cut(screen.getByText(/She died there/))).not.toBe("4");
  });

  afterEach(() => clearFilmOpening(film.tmdb_id));

  it.each(["click", "Enter"])(
    "records a note and a Back step with %s",
    async (method) => {
      scrollHeight = 2 * lineHeight;
      const pathname = `/person/${person.id}`;
      const query = "?from=browse&genres=28";
      const search = `${query}&role=director&page=4&tmdb_page_start=7`;
      function Destination() {
        const { pathname, search, state } = useLocation();
        return <output>{JSON.stringify([pathname + search, state])}</output>;
      }
      renderWithRoutes(
        [
          {
            path: pathname,
            element: (
              <PersonPage
                person={named}
                isPending={false}
                error={null}
                isNotFound={false}
                onRetry={() => {}}
                retryRef={null}
                backLinkRef={null}
              />
            ),
          },
          { path: "/movie/:id", element: <Destination /> },
        ],
        { initialEntries: [pathname + search] },
      );
      const link = filmLink();
      if (!link) throw new Error("Expected a film link in the biography");
      vi.spyOn(link, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 312.5, 80, 20),
      );

      const user = userEvent.setup();
      if (method === "Enter") {
        link.focus();
        await user.keyboard("{Enter}");
      } else {
        await user.click(link);
      }

      expect(
        JSON.parse(screen.getByRole("status").textContent ?? "null"),
      ).toEqual([
        `/movie/42${query}`,
        {
          steps: [
            {
              address: pathname + search,
              name: person.name,
              link: { place: "biography", id: 42 },
              top: 312.5,
            },
          ],
        },
      ]);
      expect(readFilmOpening(film.tmdb_id)).toStrictEqual({
        tmdb_id: film.tmdb_id,
        title: film.title,
        poster_path: film.poster_path,
        backdrop_path: film.backdrop_path,
      });
    },
  );
});
