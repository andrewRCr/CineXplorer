import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { useLocation } from "react-router";
import { KnownFor } from "@/components/person/KnownFor";
import { apiBaseUrl } from "@/config/baseUrls";
import { ROUTES } from "@/constants/routes";
import PersonDetail from "@/pages/person/PersonDetail";
import type { PersonDetail as PersonData } from "@/types/movie";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const films: PersonData["films"] = Array.from({ length: 13 }, (_, index) => ({
  ...createMockMovieListItem({
    tmdb_id: index + 1,
    title: `Film ${index + 1}`,
    release_date: index < 7 ? "2021-08-02" : "2099-01-01",
    vote_count: index === 1 ? 500 : 200 - index,
  }),
  roles: index === 0 ? ["director", "writer", "actor"] : ["director"],
  characters: index === 0 ? ["Iris"] : [],
  released: index < 7,
}));
const career: PersonData = {
  ...person,
  roles: ["director", "writer", "actor"],
  films,
  known_for: [2, 1, 3, 4, 5, 6, 7],
};

const row = () => within(screen.getByRole("region", { name: "Known for" }));
const previous = { name: "Previous films" };
const next = { name: "Next films" };

afterEach(() => {
  vi.restoreAllMocks();
});

it("shows the films in the read's ranked order under a level-two heading", () => {
  render(<KnownFor person={career} />);

  expect(
    row().getByRole("heading", { level: 2, name: "Known for" }),
  ).toBeVisible();
  expect(row().getAllByRole("article")).toEqual(
    [2, 1, 3, 4, 5, 6, 7].map((id) =>
      row().getByRole("article", { name: `Film ${id}` }),
    ),
  );
});

it("names its list and keeps it out of the Tab order", () => {
  render(<KnownFor person={career} />);

  // Firefox makes a scrolling list a Tab stop of its own
  expect(row().getByRole("list", { name: "Known for" })).toHaveAttribute(
    "tabindex",
    "-1",
  );
});

it("leaves out the section when the read picks no films", () => {
  render(
    <KnownFor
      person={{ ...career, films: films.slice(0, 12), known_for: [] }}
    />,
  );

  expect(
    screen.queryByRole("region", { name: "Known for" }),
  ).not.toBeInTheDocument();
});

it("puts each film's crew roles and characters beneath its card", () => {
  render(<KnownFor person={career} />);

  for (const item of row().getAllByRole("listitem")) {
    const card = within(item).getByRole("article");
    const title = card.getAttribute("aria-label");
    const caption = within(item).getByText(
      title === "Film 1" ? "Director, Writer, Iris" : "Director",
    );
    expect(card).not.toContainElement(caption);
    expect(card).toAppearBefore(caption);
    expect(caption).toBeVisible();
  }
});

it("omits the line for someone with a single crew role", () => {
  render(
    <KnownFor
      person={{
        ...career,
        roles: ["director"],
        films: films.map((film) => ({
          ...film,
          roles: ["director"],
          characters: [],
        })),
      }}
    />,
  );

  expect(row().getAllByRole("article")).toHaveLength(7);
  expect(row().queryByText("Director")).not.toBeInTheDocument();
});

function Destination() {
  const location = useLocation();
  return (
    <>
      <output aria-label="Film address">
        {location.pathname}
        {location.search}
      </output>
      <output aria-label="Navigation state">
        {JSON.stringify(location.state)}
      </output>
    </>
  );
}

it("adds a step for the row's link even when the same film is in the grid", async () => {
  const address = `/person/${person.id}?from=browse&genres=28&role=director&page=2&tmdb_page_start=3`;
  mockViewport(1280, 900, false);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);
  server.use(
    http.get(`${apiBaseUrl}/people/${person.id}`, () =>
      HttpResponse.json(career),
    ),
  );
  renderWithRoutes(
    [
      { path: ROUTES.PERSON_DETAIL, element: <PersonDetail /> },
      { path: ROUTES.MOVIE_DETAIL, element: <Destination /> },
    ],
    { initialRoute: address },
  );
  const section = await screen.findByRole("region", { name: "Known for" });
  const name = { name: "Film 2" };
  const poster = within(section).getByRole("link", name);
  const grid = within(screen.getByRole("region", { name: "Films" }));
  expect(grid.getByRole("link", name)).toHaveAttribute(
    "href",
    "/movie/2?from=browse&genres=28",
  );
  vi.spyOn(poster, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 275.5, 80, 120),
  );

  await userEvent.setup().click(poster);

  expect(
    screen.getByRole("status", { name: "Film address" }),
  ).toHaveTextContent("/movie/2?from=browse&genres=28");
  expect(
    JSON.parse(
      screen.getByRole("status", { name: "Navigation state" }).textContent ||
        "null",
    ),
  ).toEqual({
    steps: [
      {
        address,
        name: person.name,
        link: { place: "known-for", id: 2 },
        top: 275.5,
      },
    ],
  });
});

function supplyRowGeometry(viewport: number, width: number) {
  const screenSize = mockViewport(viewport, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      const cardWidth = Number.parseFloat(
        this.style.getPropertyValue("--poster-card-width"),
      );
      return Math.round(7 * cardWidth + 6 * 16);
    },
  );
  const readBounds = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this instanceof HTMLUListElement)
        return new DOMRect(0, 200, width, 315);
      if (this instanceof HTMLLIElement) {
        // eslint-disable-next-line testing-library/no-node-access
        const list = this.parentElement;
        if (list) {
          // eslint-disable-next-line testing-library/no-node-access
          const index = Array.from(list.children).indexOf(this);
          const cardWidth = Number.parseFloat(
            list.style.getPropertyValue("--poster-card-width"),
          );
          return new DOMRect(
            index * (cardWidth + 16) - list.scrollLeft,
            200,
            cardWidth,
            315,
          );
        }
      }
      if (this instanceof HTMLAnchorElement)
        return new DOMRect(0, 200, 100, 267);
      return readBounds.call(this);
    },
  );
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options === "object") this.scrollLeft = options.left ?? 0;
    fireEvent.scroll(this);
  });
  return screenSize;
}

it("shows arrows from md only at the edges with films on that side", async () => {
  supplyRowGeometry(768, 760);
  render(<KnownFor person={career} />);
  const user = userEvent.setup();

  expect(row().queryByRole("button", previous)).not.toBeInTheDocument();
  await user.click(row().getByRole("button", next));
  expect(row().queryByRole("button", next)).not.toBeInTheDocument();
  await user.click(row().getByRole("button", previous));
  expect(row().queryByRole("button", previous)).not.toBeInTheDocument();
  expect(row().getByRole("button", next)).toBeVisible();
});

it("has no arrows on a phone even with more films to scroll to", () => {
  supplyRowGeometry(390, 358);
  render(<KnownFor person={career} />);

  const list = row().getByRole("list");
  expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
  expect(row().queryByRole("button", next)).not.toBeInTheDocument();
  expect(row().queryByRole("button", previous)).not.toBeInTheDocument();
});

it.each([
  { action: "pages to the end", recipient: "Film 4", left: 582 },
  { action: "is hidden below md", recipient: "Film 2", left: 0 },
])(
  "hands off focus when a focused arrow $action",
  async ({ action, recipient, left }) => {
    const { resize } = supplyRowGeometry(768, 760);
    render(<KnownFor person={career} />);
    const user = userEvent.setup();
    await user.tab();
    expect(row().getByRole("button", next)).toHaveFocus();

    if (action === "pages to the end") await user.keyboard("{Enter}");
    else resize(767, 800);

    await waitFor(() =>
      expect(row().queryByRole("button", next)).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(row().getByRole("link", { name: recipient })).toHaveFocus(),
    );
    expect(row().getByRole("list").scrollLeft).toBe(left);
  },
);
