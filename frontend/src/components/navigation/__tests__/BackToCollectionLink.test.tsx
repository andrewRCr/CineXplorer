import userEvent from "@testing-library/user-event";
import { useLocation, useSearchParams } from "react-router";
import { http, HttpResponse } from "msw/http";
import type { BackStep } from "@/components/navigation/backSteps";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";
import PersonDetail from "@/pages/person/PersonDetail";
import { styleSystem } from "@tests/helpers/theme-styles";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { within } from "@testing-library/react";
/**
 * tests for BackToCollectionLink component
 *
 * provides "Back to Results" navigation that:
 * - preserves filter parameters from the original collection view
 * - signals scroll restoration via React Router location state
 * - supports Browse routes, preset routes, and search routes
 *
 * test coverage:
 * - URL building from search params (routes and query strings)
 * - parameter filtering (excludes pagination, includes filters)
 * - location state for scroll restoration
 * - component rendering (label, variant, styling)
 */

import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@tests/helpers/test-renderer";
import { BackToCollectionLink } from "@/components/navigation/BackToCollectionLink";

// =============================================================================
// helpers
// =============================================================================

/**
 * creates URLSearchParams from a simple object.
 * convenience helper for test readability.
 */
function createSearchParams(params: Record<string, string>): URLSearchParams {
  return new URLSearchParams(params);
}

/**
 * gets the href from a link element.
 * React Router's Link renders as an anchor tag.
 */
function getLinkHref(): string {
  const link = screen.getByRole("link");
  return link.getAttribute("href") || "";
}

// =============================================================================
// tests
// =============================================================================

describe("BackToCollectionLink", () => {
  describe("URL building from search params", () => {
    it("builds search URL from from=search with query", () => {
      const searchParams = createSearchParams({
        from: "search",
        q: "inception",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/search?q=inception");
    });

    it("builds browse URL from from=browse with filters", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/browse?genres=28");
    });

    it("builds preset URL from from=now-playing", () => {
      const searchParams = createSearchParams({
        from: "now-playing",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/browse/now-playing");
    });

    it("builds preset URL from from=upcoming", () => {
      const searchParams = createSearchParams({
        from: "upcoming",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/browse/upcoming");
    });

    it("builds preset URL from from=top-rated", () => {
      const searchParams = createSearchParams({
        from: "top-rated",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/browse/top-rated");
    });

    it("defaults to now-playing when from param is missing", () => {
      const searchParams = createSearchParams({});

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/browse/now-playing");
    });

    it("preserves filter params in preset URLs", () => {
      const searchParams = createSearchParams({
        from: "now-playing",
        minYear: "2020",
        genres: "28",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      expect(href).toContain("/browse/now-playing?");
      expect(href).toContain("minYear=2020");
      expect(href).toContain("genres=28");
    });

    it("builds browse URL with multiple filter params", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
        minYear: "2020",
        maxYear: "2024",
        minRating: "7",
        sortBy: "vote_average.desc",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      expect(href).toContain("/browse?");
      expect(href).toContain("genres=28");
      expect(href).toContain("minYear=2020");
      expect(href).toContain("maxYear=2024");
      expect(href).toContain("minRating=7");
      expect(href).toContain("sortBy=vote_average.desc");
    });
  });

  describe("parameter filtering", () => {
    it("excludes page param from URL", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
        page: "5",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      expect(href).not.toContain("page=");
      expect(href).toContain("genres=28");
    });

    it("excludes tmdb_page_start param from URL", () => {
      const searchParams = createSearchParams({
        from: "browse",
        minYear: "2020",
        tmdb_page_start: "10",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      expect(href).not.toContain("tmdb_page_start=");
      expect(href).toContain("minYear=2020");
    });

    it("excludes the person role from the collection address", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
        role: "cast",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/browse?genres=28");
    });

    it("excludes from param from query string", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      // 'from' should be used to determine route, not appear in query string
      expect(href).not.toContain("from=");
    });

    it("excludes empty string values", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
        minYear: "",
        maxYear: "",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      expect(href).not.toContain("minYear=");
      expect(href).not.toContain("maxYear=");
      expect(href).toContain("genres=28");
    });

    it("includes valid filter params while excluding pagination", () => {
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
        minYear: "2020",
        sortBy: "popularity.desc",
        page: "3",
        tmdb_page_start: "15",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      // should include filter params
      expect(href).toContain("genres=28");
      expect(href).toContain("minYear=2020");
      expect(href).toContain("sortBy=popularity.desc");
      // should exclude pagination params
      expect(href).not.toContain("page=");
      expect(href).not.toContain("tmdb_page_start=");
    });

    it("handles URL encoding for special characters", () => {
      const searchParams = createSearchParams({
        from: "search",
        q: "star wars: a new hope",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      // spaces should be encoded
      expect(href).toContain("/search?");
      expect(href).toContain("q=");
      // value should be URL-encoded
      expect(href).not.toContain("star wars");
    });
  });

  describe("location state", () => {
    // note: testing location state directly requires capturing navigation.
    // we test the observable behavior: component passes state to Link.

    it("renders as a React Router Link element", () => {
      const searchParams = createSearchParams({ from: "browse" });

      render(<BackToCollectionLink searchParams={searchParams} />);

      // React Router Link renders as an anchor
      const link = screen.getByRole("link");
      expect(link).toBeInTheDocument();
    });

    it("link is clickable and navigable", () => {
      const searchParams = createSearchParams({ from: "browse" });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const link = screen.getByRole("link");
      // should not throw on click (basic sanity check)
      expect(() => fireEvent.click(link)).not.toThrow();
    });

    it("link has no text decoration", () => {
      const searchParams = createSearchParams({ from: "browse" });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const link = screen.getByRole("link");
      expect(link).toHaveStyle({ textDecoration: "none" });
    });
  });

  describe("component rendering", () => {
    it.each([
      ["browse", "Back to Results", "Results"],
      ["home", "Back to Home", "Home"],
      ["watchlist", "Back to Watchlist", "Watchlist"],
      ["library", "Back to Library", "Library"],
      ["history", "Back to History", "History"],
    ])(
      "from %s, is named %s and shows the place it returns to",
      (from, name, place) => {
        const searchParams = createSearchParams({ from });

        render(<BackToCollectionLink searchParams={searchParams} />);

        const link = screen.getByRole("link", { name });
        expect(within(link).getByText(place, { exact: true })).toBeVisible();
        expect(screen.queryByText(name)).not.toBeInTheDocument();
      },
    );

    it("renders with custom label", () => {
      const searchParams = createSearchParams({ from: "search" });

      render(
        <BackToCollectionLink
          searchParams={searchParams}
          label="Return to Search"
        />,
      );

      expect(screen.getByText("Return to Search")).toBeInTheDocument();
      expect(screen.queryByText("Back to Results")).not.toBeInTheDocument();
    });

    it("is one link with no button inside it, reached by one press of Tab", async () => {
      const user = userEvent.setup();
      const searchParams = createSearchParams({ from: "browse" });

      render(
        <>
          <BackToCollectionLink searchParams={searchParams} />
          <button type="button">Next control</button>
        </>,
      );

      const link = screen.getByRole("link", { name: "Back to Results" });
      expect(within(link).queryByRole("button")).not.toBeInTheDocument();

      await user.tab();
      expect(link).toHaveFocus();
      // the next press leaves the back link for the control after it
      await user.tab();
      expect(
        screen.getByRole("button", { name: "Next control" }),
      ).toHaveFocus();
    });

    it("renders with default variant (outline)", () => {
      const searchParams = createSearchParams({ from: "browse" });

      render(<BackToCollectionLink searchParams={searchParams} />);

      // verify the link renders - variant is passed to Chakra Button
      const link = screen.getByRole("link");
      expect(link).toBeInTheDocument();
    });

    it("accepts ghost variant prop", () => {
      const searchParams = createSearchParams({ from: "browse" });

      // should render without error when ghost variant is passed
      render(
        <BackToCollectionLink searchParams={searchParams} variant="ghost" />,
      );

      const link = screen.getByRole("link");
      expect(link).toBeInTheDocument();
    });

    it("accepts solid variant prop", () => {
      const searchParams = createSearchParams({ from: "browse" });

      // should render without error when solid variant is passed
      render(
        <BackToCollectionLink searchParams={searchParams} variant="solid" />,
      );

      const link = screen.getByRole("link");
      expect(link).toBeInTheDocument();
    });

    it("renders left arrow indicator", () => {
      const searchParams = createSearchParams({ from: "browse" });

      render(<BackToCollectionLink searchParams={searchParams} />);

      // arrow is rendered as LuArrowLeft icon (SVG)
      const link = screen.getByRole("link");
      const svg = within(link).getByTestId("back-to-results-icon");
      expect(svg).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles empty URLSearchParams", () => {
      const searchParams = new URLSearchParams();

      render(<BackToCollectionLink searchParams={searchParams} />);

      // should default to now-playing
      expect(getLinkHref()).toBe("/browse/now-playing");
    });

    it("handles search route with no query", () => {
      const searchParams = createSearchParams({
        from: "search",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(getLinkHref()).toBe("/search");
    });

    it("handles unknown from value as preset route", () => {
      const searchParams = createSearchParams({
        from: "custom-preset",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      // unknown values are treated as preset routes
      expect(getLinkHref()).toBe("/browse/custom-preset");
    });

    it("names an unknown from value that matches an inherited property Back to Results", () => {
      const searchParams = createSearchParams({ from: "constructor" });

      render(<BackToCollectionLink searchParams={searchParams} />);

      expect(
        screen.getByRole("link", { name: "Back to Results" }),
      ).toBeInTheDocument();
      expect(getLinkHref()).toBe("/browse/constructor");
    });

    it("preserves param order in query string (alphabetical by implementation)", () => {
      // note: URLSearchParams.forEach iterates in insertion order,
      // which is preserved in the query string. this test documents that behavior.
      const searchParams = createSearchParams({
        from: "browse",
        genres: "28",
        minYear: "2020",
      });

      render(<BackToCollectionLink searchParams={searchParams} />);

      const href = getLinkHref();
      expect(href).toMatch(/genres=28.*minYear=2020|minYear=2020.*genres=28/);
    });
  });
});

it.each([
  ["from=watchlist&sort=title", "Back to Watchlist", "/watchlist?sort=title"],
  [
    "from=library&liked=true&sort=rating&direction=asc",
    "Back to Library",
    "/library?liked=true&sort=rating&direction=asc",
  ],
  ["from=history", "Back to History", "/history"],
])("returns to the personal collection for %s", async (query, name, path) => {
  const user = userEvent.setup();
  renderWithRoutes(
    [
      {
        path: "/movie/:id",
        element: (
          <BackToCollectionLink searchParams={new URLSearchParams(query)} />
        ),
      },
      { path: "*", element: <ReturnLocation /> },
    ],
    { initialRoute: `/movie/1?${query}` },
  );
  const link = screen.getByRole("link", { name });
  expect(link).toHaveAttribute("href", path);
  await user.click(link);
  expect(screen.getByLabelText("Returned address")).toHaveTextContent(path);
  expect(screen.getByLabelText("Restore scroll")).toHaveTextContent("true");
});
function ReturnLocation() {
  const location = useLocation();
  const state: unknown = location.state;
  return (
    <>
      <output aria-label="Returned address">
        {location.pathname}
        {location.search}
      </output>
      <output aria-label="Returned state">{JSON.stringify(state)}</output>
      <output aria-label="Restore scroll">
        {String(
          typeof state === "object" &&
            state !== null &&
            "restoreScroll" in state &&
            state.restoreScroll,
        )}
      </output>
    </>
  );
}

it("returns directly to Home without collection parameters", () => {
  render(
    <BackToCollectionLink
      searchParams={new URLSearchParams("from=home&film=550&genres=28&page=2")}
    />,
  );
  expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute(
    "href",
    "/",
  );
});

const firstStep: BackStep = {
  address: "/movie/41?from=browse&genres=28",
  name: "Low Tide",
  link: { place: "directors", id: 71 },
  top: 135.25,
};
const lastStep: BackStep = {
  address: "/person/71?from=browse&genres=28&role=director",
  name: "Ada Marlow",
  link: { place: "films", id: 42 },
  top: -12.5,
};

function JourneyBack() {
  const [searchParams] = useSearchParams();
  return (
    <>
      <BackToCollectionLink searchParams={searchParams} />
      <ReturnLocation />
    </>
  );
}

function expectReturn(address: string, state: unknown) {
  expect(
    screen.getByRole("status", { name: "Returned address" }).textContent,
  ).toBe(address);
  const output = screen.getByRole("status", { name: "Returned state" });
  expect(JSON.parse(output.textContent || "null")).toEqual(state);
}

it("retraces two pages and returns to the collection with scroll restoration", async () => {
  const user = userEvent.setup();
  const start = "/movie/42?from=browse&genres=28";
  renderWithRoutes(
    [
      { path: "/movie/:id", element: <JourneyBack /> },
      { path: "/person/:id", element: <JourneyBack /> },
      {
        path: "/browse",
        element: <ReturnLocation />,
      },
    ],
    {
      initialEntries: [
        {
          pathname: "/movie/42",
          search: "?from=browse&genres=28",
          state: { steps: [firstStep, lastStep] },
        },
      ],
    },
  );

  const back = screen.getByRole("link", { name: "Back to Ada Marlow" });
  expect(back).toHaveAttribute("href", lastStep.address);
  await user.keyboard("{Control>}");
  await user.click(back);
  await user.keyboard("{/Control}");
  expectReturn(start, { steps: [firstStep, lastStep] });

  await user.click(back);
  expectReturn(lastStep.address, {
    steps: [firstStep],
    landing: { link: lastStep.link, top: lastStep.top },
  });
  await user.click(screen.getByRole("link", { name: "Back to Low Tide" }));
  expectReturn(firstStep.address, {
    steps: [],
    landing: { link: firstStep.link, top: firstStep.top },
  });
  await user.click(screen.getByRole("link", { name: "Back to Results" }));
  expectReturn("/browse?genres=28", { restoreScroll: true });
});

it.each([
  { reason: "unrelated state", state: { normalizedFrom: "old" } },
  {
    reason: "one damaged step",
    state: { steps: [{ ...firstStep, top: "135" }, lastStep] },
  },
  {
    reason: "an empty list with a landing",
    state: { steps: [], landing: { link: firstStep.link, top: firstStep.top } },
  },
])("returns to the named collection for $reason", async ({ state }) => {
  const user = userEvent.setup();
  renderWithRoutes(
    [
      { path: "/person/:id", element: <JourneyBack /> },
      {
        path: "/library",
        element: <ReturnLocation />,
      },
    ],
    {
      initialEntries: [
        {
          pathname: "/person/71",
          search: "?from=library&liked=true&role=director",
          state,
        },
      ],
    },
  );

  await user.click(screen.getByRole("link", { name: "Back to Library" }));
  expectReturn("/library?liked=true", { restoreScroll: true });
});

const detailStates = [
  {
    resource: "movies",
    path: "/movie/42",
    title: "Film",
    page: <MovieDetail />,
  },
  {
    resource: "people",
    path: "/person/71",
    title: "Person",
    page: <PersonDetail />,
  },
].flatMap((detail) =>
  (["loading", "not found", "error"] as const).map((view) => ({
    ...detail,
    view,
  })),
);

it.each(detailStates)(
  "follows the same step while $title is $view",
  async ({ resource, path, title, page, view }) => {
    const user = userEvent.setup();
    const held = gate();
    const previous = { ...firstStep, address: "/movie/41?from=browse" };
    const match = path.startsWith("/movie/") ? "/movie/:id" : "/person/:id";
    server.use(
      http.get(
        `${apiBaseUrl}/${resource}/${path.split("/").at(-1)}`,
        async () => {
          if (view === "loading") await held.wait;
          return HttpResponse.json(
            { detail: "The catalogue is unavailable." },
            {
              status: view === "not found" ? 404 : 503,
            },
          );
        },
      ),
    );

    try {
      renderWithRoutes(
        [
          { path: match, element: page },
          {
            path: "/movie/41",
            element: <ReturnLocation />,
          },
        ],
        {
          initialEntries: [
            {
              pathname: path,
              search: "?from=browse",
              state: { steps: [previous] },
            },
          ],
        },
      );
      if (view === "loading") {
        expect(
          screen.queryByRole("heading", { level: 1 }),
        ).not.toBeInTheDocument();
      } else {
        const name =
          view === "not found"
            ? `${title} not found`
            : `Couldn't load this ${title.toLowerCase()}.`;
        expect(await screen.findByRole("heading", { name })).toBeVisible();
      }
      await user.click(screen.getByRole("link", { name: "Back to Low Tide" }));

      expectReturn(previous.address, {
        steps: [],
        landing: { link: previous.link, top: previous.top },
      });
    } finally {
      held.release();
    }
  },
);

const longName =
  "The Last Lantern Keeper on the Far Side of the River After Midnight";

it("uses the whole accessible name for a long step", () => {
  renderWithRoutes([{ path: "/person/:id", element: <JourneyBack /> }], {
    initialEntries: [
      {
        pathname: "/person/71",
        state: { steps: [{ ...firstStep, name: longName }] },
      },
    ],
  });
  const link = screen.getByRole("link", {
    name: `Back to ${longName}`,
  });
  expect(within(link).getByText(longName, { exact: true })).toBeInTheDocument();
});

it("caps the visible label at 320px and gives overflowing text an ellipsis", () => {
  render(
    <BackToCollectionLink
      searchParams={new URLSearchParams()}
      label={`Back to ${longName}`}
    />,
    { system: styleSystem },
  );
  const link = screen.getByRole("link", {
    name: `Back to ${longName}`,
  });
  const place = within(link).getByText(longName, { exact: true });
  expect(place).toHaveStyle({
    "max-width": "320px",
    overflow: "hidden",
    "text-overflow": "ellipsis",
    "white-space": "nowrap",
  });
});
