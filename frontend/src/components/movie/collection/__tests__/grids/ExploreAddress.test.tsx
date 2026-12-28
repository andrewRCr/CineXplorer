import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLayoutEffect } from "react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router";
import { HttpResponse, http } from "msw/http";
import { describe, expect, it } from "vitest";
import { TestProviders } from "@tests/helpers/test-providers";
import { server } from "@tests/mocks/server";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";
import { apiBaseUrl } from "@/config/baseUrls";
import { filterYears } from "@/constants/filterBounds";
import { browsePage } from "./grid-test-utils";

const endpoints = {
  "/browse": "browse",
  "/browse/now-playing": "now-playing",
  "/browse/upcoming": "upcoming",
  "/search": "search",
} as const;

function visit(path: keyof typeof endpoints, search: string) {
  const requests: Record<string, string>[] = [];
  const arrivals: { search: string; action: string; state: unknown }[] = [];
  server.use(
    http.get(`${apiBaseUrl}/movies/${endpoints[path]}`, ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json(browsePage(1, 1));
    }),
  );

  function AddressHistory() {
    const location = useLocation();
    const action = useNavigationType();
    useLayoutEffect(() => {
      arrivals.push({ search: location.search, state: location.state, action });
    }, [action, location]);
    return null;
  }

  render(
    <TestProviders>
      <MemoryRouter
        initialEntries={[{ pathname: path, search, key: "arrival" }]}
      >
        <AddressHistory />
        <Routes>
          <Route
            path={path}
            element={
              <MovieCollectionLayout
                showBrowseControls={path !== "/search"}
                renderPageHeader={false}
              />
            }
          >
            <Route index element={<VirtualizedMovieGrid />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </TestProviders>,
  );
  return { arrivals, requests };
}

const { current, last } = filterYears();

describe("Explore addresses", () => {
  const popular = "Popular films";
  const cases: [
    search: string,
    title: string,
    filters: string,
    correctedSearch?: string,
  ][] = [
    [
      "?minYear=2005&maxYear=2005",
      "Popular films, 2005",
      "release_date_gte=2005-01-01&release_date_lte=2005-12-31",
    ],
    [
      "?minYear=2025",
      "Popular films, since 2025",
      `release_date_gte=2025-01-01&release_date_lte=${current}-12-31`,
    ],
    [
      "?maxYear=2025",
      "Popular films, through 2025",
      "release_date_lte=2025-12-31",
    ],
    [
      `?maxYear=${last}`,
      `Popular films, through ${last}`,
      `release_date_lte=${last}-12-31`,
    ],
    [
      "?minYear=no&maxYear=1999",
      "Popular films, through 1999",
      "release_date_lte=1999-12-31",
      "?maxYear=1999",
    ],
    [
      "?minYear=2005&maxYear=1990",
      "Popular films, 1990–2005",
      "release_date_gte=1990-01-01&release_date_lte=2005-12-31",
      "?minYear=1990&maxYear=2005",
    ],
    ["?genres=99999", popular, "", ""],
    ["?genres=28junk", popular, "", ""],
    [
      "?genres=35,28,35",
      "Popular action and comedy films",
      "genres=35,28",
      "?genres=35%2C28",
    ],
    [
      "?certifications=TV-MA,PG",
      popular,
      "certification=PG&certification_country=US",
      "?certifications=PG",
    ],
    [
      "?certifications=R,PG,R",
      popular,
      "certification=R|PG&certification_country=US",
      "?certifications=R%2CPG",
    ],
    ["?language=unknown", popular, "", ""],
    ["?sortBy=unknown", popular, "", ""],
    [
      "?language=fr&language=en&source=one&source=two",
      "Popular French-language films",
      "language=fr",
      "?source=one&source=two&language=fr",
    ],
    [
      "?minRating=7.12345678",
      popular,
      "vote_average_gte=7.1",
      "?minRating=7.1",
    ],
    ["?minRating=7.0", popular, "vote_average_gte=7", "?minRating=7"],
    ["?minRating=.5", popular, "vote_average_gte=0.5", "?minRating=0.5"],
    ["?minRating=.35", popular, "vote_average_gte=0.4", "?minRating=0.4"],
    ["?minRating=4.35", popular, "vote_average_gte=4.4", "?minRating=4.4"],
    [
      "?minRating=8&maxRating=5",
      popular,
      "vote_average_gte=5&vote_average_lte=8",
      "?minRating=5&maxRating=8",
    ],
    [
      "?minRating=11&maxRating=5",
      popular,
      "vote_average_gte=5",
      "?minRating=5",
    ],
    [
      "?minYear=1899&maxYear=1999",
      "Popular films, through 1999",
      "release_date_lte=1999-12-31",
      "?maxYear=1999",
    ],
    [`?minYear=${current + 1}`, popular, "", ""],
    [
      `?minYear=1999&maxYear=${last + 1}`,
      "Popular films, since 1999",
      `release_date_gte=1999-01-01&release_date_lte=${current}-12-31`,
      "?minYear=1999",
    ],
  ];

  it.each(cases)(
    "opens All films at %s",
    async (search, title, filters, correctedSearch) => {
      const { arrivals, requests } = visit("/browse", search);

      expect(
        screen.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      expect(requests).toEqual([
        {
          page: "1",
          sort_by: "popularity.desc",
          ...Object.fromEntries(new URLSearchParams(filters)),
        },
      ]);
      expect(arrivals).toEqual([
        { search, action: "POP", state: null },
        ...(correctedSearch === undefined
          ? []
          : [
              {
                search: correctedSearch,
                action: "REPLACE",
                state: { normalizedFrom: "arrival" },
              },
            ]),
      ]);
    },
  );

  it.each([
    [
      "/browse/now-playing",
      "?minYear=2005&sortBy=original_title.asc&language=ja&genres=27,99999",
      "?genres=27&language=ja",
      "Popular Japanese-language horror films in theaters",
      { genres: "27", language: "ja" },
    ],
    [
      "/browse/upcoming",
      "?minYear=2005&maxYear=2006&sortBy=vote_average.desc&genres=27,99999",
      "?genres=27",
      "Most anticipated horror films",
      { genres: "27" },
    ],
    [
      "/browse",
      "?sortBy=original_title.asc&genres=27,99999",
      "?genres=27",
      "Popular horror films",
      { genres: "27" },
    ],
  ] as const)(
    "combines the corrections on %s in one replacement",
    async (path, search, correctedSearch, title, filters) => {
      const { arrivals, requests } = visit(path, search);

      expect(
        screen.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      expect(requests).toEqual([
        { page: "1", sort_by: "popularity.desc", ...filters },
      ]);
      expect(arrivals).toEqual([
        { search, action: "POP", state: null },
        {
          search: correctedSearch,
          action: "REPLACE",
          state: { normalizedFrom: "arrival" },
        },
      ]);
    },
  );

  it("keeps a valid alphabetical address and lets the old row change its sort", async () => {
    const user = userEvent.setup();
    const search = "?language=fr&sortBy=original_title.asc&genres=%32%37";
    const { arrivals, requests } = visit("/browse", search);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "French-language horror films, A to Z",
      }),
    ).toBeVisible();
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    expect(arrivals).toEqual([{ search, action: "POP", state: null }]);
    const sort = screen.getByRole("combobox", { name: "Sort by" });
    expect(sort).toHaveTextContent("Alphabetical");

    await user.click(sort);
    await user.click(await screen.findByRole("option", { name: "Newest" }));

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Newest French-language horror films",
      }),
    ).toBeVisible();
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    expect(requests).toEqual([
      {
        page: "1",
        genres: "27",
        language: "fr",
        sort_by: "original_title.asc",
      },
      { page: "1", genres: "27", language: "fr", sort_by: "release_date.desc" },
    ]);
  });

  it("keeps Search's permissive reading while resetting its unavailable sort", async () => {
    const search =
      "?query=Alien&genres=28junk&minRating=7.0&sortBy=original_title.asc";
    const { arrivals, requests } = visit("/search", search);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Search results for “Alien”",
      }),
    ).toBeVisible();
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    expect(requests).toEqual([
      {
        page: "1",
        query: "Alien",
        genres: "28",
        vote_average_gte: "7.0",
        sort_by: "popularity.desc",
      },
    ]);
    expect(arrivals).toEqual([
      { search, action: "POP", state: null },
      {
        search: "?query=Alien&genres=28&minRating=7.0",
        action: "REPLACE",
        state: { normalizedFrom: "arrival" },
      },
    ]);
  });
});
