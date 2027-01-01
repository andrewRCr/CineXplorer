import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Fragment, useLayoutEffect } from "react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw/http";
import { describe, expect, it, vi } from "vitest";
import { mockViewport } from "@tests/helpers/viewport";
import { TestProviders } from "@tests/helpers/test-providers";
import { server } from "@tests/mocks/server";
import MovieCollectionLayout from "@/components/movie/collection/MovieCollectionLayout";
import VirtualizedMovieGrid from "@/components/movie/collection/VirtualizedMovieGrid";
import { apiBaseUrl } from "@/config/baseUrls";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import { queryClient } from "@/lib/queryClient";
import { filterYears } from "@/constants/filterBounds";
import { browsePage } from "./grid-test-utils";

const endpoints = {
  "/browse": "browse",
  "/browse/now-playing": "now-playing",
  "/browse/upcoming": "upcoming",
  "/search": "search",
} as const;

function visit(
  path: keyof typeof endpoints,
  search: string,
  { phone = false, tablet = false, fresh = false } = {},
) {
  if (phone) {
    mockViewport(390, 844);
    // jsdom needs layout boxes for the sheet's focus trap
    const clientRects = HTMLElement.prototype.getClientRects;
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
      function (this: HTMLElement) {
        const rendered =
          // eslint-disable-next-line testing-library/no-node-access -- restrict the layout shim to visible dialog controls
          this.closest('[role="dialog"]') && !this.closest("[hidden]");
        if (!rendered) return clientRects.call(this);
        const box = new DOMRect(0, 0, 100, 24);
        return Object.assign([box], {
          item: (index: number) => (index === 0 ? box : null),
        });
      },
    );
  }
  if (tablet) mockViewport(768, 720);
  const Frame = phone || tablet ? ShellProvider : Fragment;
  const requests: Record<string, string>[] = [];
  const arrivals: { search: string; action: string; state: unknown }[] = [];
  server.use(
    http.get(`${apiBaseUrl}/movies/${endpoints[path]}`, ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json(browsePage(requests.length, 1));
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

  const routes = (
    <MemoryRouter initialEntries={[{ pathname: path, search, key: "arrival" }]}>
      <AddressHistory />
      <Frame>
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
      </Frame>
    </MemoryRouter>
  );
  render(
    <TestProviders>
      {fresh ? (
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: queryClient.getDefaultOptions() })
          }
        >
          {routes}
        </QueryClientProvider>
      ) : (
        routes
      )}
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
    row: string,
    correctedSearch?: string,
  ][] = [
    [
      "?minYear=2005&maxYear=2005",
      "Popular films, 2005",
      "release_date_gte=2005-01-01&release_date_lte=2005-12-31",
      "Year 2005",
    ],
    [
      "?minYear=2025",
      "Popular films, since 2025",
      `release_date_gte=2025-01-01&release_date_lte=${current}-12-31`,
      "Year Since 2025",
    ],
    [
      "?maxYear=2025",
      "Popular films, through 2025",
      "release_date_lte=2025-12-31",
      "Year Through 2025",
    ],
    [
      `?maxYear=${last}`,
      `Popular films, through ${last}`,
      `release_date_lte=${last}-12-31`,
      `Year Through ${last}`,
    ],
    [
      "?minYear=no&maxYear=1999",
      "Popular films, through 1999",
      "release_date_lte=1999-12-31",
      "Year Through 1999",
      "?maxYear=1999",
    ],
    [
      "?minYear=2005&maxYear=1990",
      "Popular films, 1990–2005",
      "release_date_gte=1990-01-01&release_date_lte=2005-12-31",
      "Year 1990–2005",
      "?minYear=1990&maxYear=2005",
    ],
    ["?genres=99999", popular, "", "Genre Any", ""],
    ["?genres=28junk", popular, "", "Genre Any", ""],
    [
      "?genres=35,28,35",
      "Popular action and comedy films",
      "genres=35,28",
      "Genre Action, Comedy",
      "?genres=35%2C28",
    ],
    [
      "?certifications=TV-MA,PG",
      popular,
      "certification=PG&certification_country=US",
      "Certification PG",
      "?certifications=PG",
    ],
    [
      "?certifications=R,PG,R",
      popular,
      "certification=R|PG&certification_country=US",
      "Certification PG, R",
      "?certifications=R%2CPG",
    ],
    ["?language=unknown", popular, "", "Language Any", ""],
    ["?sortBy=unknown", popular, "", "Language Any", ""],
    [
      "?language=fr&language=en&source=one&source=two",
      "Popular French-language films",
      "language=fr",
      "Language French",
      "?source=one&source=two&language=fr",
    ],
    [
      "?minRating=7.12345678",
      popular,
      "vote_average_gte=7.1",
      "Rating 7.1+",
      "?minRating=7.1",
    ],
    [
      "?minRating=7.0",
      popular,
      "vote_average_gte=7",
      "Rating 7+",
      "?minRating=7",
    ],
    [
      "?minRating=.5",
      popular,
      "vote_average_gte=0.5",
      "Rating 0.5+",
      "?minRating=0.5",
    ],
    [
      "?minRating=.35",
      popular,
      "vote_average_gte=0.4",
      "Rating 0.4+",
      "?minRating=0.4",
    ],
    [
      "?minRating=4.35",
      popular,
      "vote_average_gte=4.4",
      "Rating 4.4+",
      "?minRating=4.4",
    ],
    [
      "?minRating=8&maxRating=5",
      popular,
      "vote_average_gte=5&vote_average_lte=8",
      "Rating 5–8",
      "?minRating=5&maxRating=8",
    ],
    [
      "?minRating=11&maxRating=5",
      popular,
      "vote_average_gte=5",
      "Rating 5+",
      "?minRating=5",
    ],
    [
      "?minYear=1899&maxYear=1999",
      "Popular films, through 1999",
      "release_date_lte=1999-12-31",
      "Year Through 1999",
      "?maxYear=1999",
    ],
    [`?minYear=${current + 1}`, popular, "", "Year Any", ""],
    [
      `?minYear=1999&maxYear=${last + 1}`,
      "Popular films, since 1999",
      `release_date_gte=1999-01-01&release_date_lte=${current}-12-31`,
      "Year Since 1999",
      "?minYear=1999",
    ],
  ];

  it.each(cases)(
    "opens All films at %s",
    async (search, title, filters, _row, correctedSearch) => {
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

  it.each(cases.map(([search, , , row]) => ({ search, row })))(
    "shows $row in the sheet from $search",
    async ({ search, row }) => {
      visit("/browse", search, { phone: true });
      expect(
        screen.getByRole("combobox", { name: "Sort by" }),
      ).toHaveTextContent("Most Popular");
      await openPhoneFilters();
      expect(screen.getByRole("button", { name: row })).toBeVisible();
    },
  );

  it.each(cases)(
    "shows the corrected row from %s",
    async (search, _, __, row) => {
      visit("/browse", search);
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      const space = row.indexOf(" ");
      const filter = row.slice(0, space);
      const value = row.slice(space + 1);
      const [first, ...more] = value.split(", ");
      const words = more.length ? `${first} +${more.length}` : first;
      const label = value === "Any" ? filter : `${filter}: ${words}`;
      const button = rowFilters().getByRole("button", { name: label });
      expect(button).toHaveTextContent(
        value === "Any" ? filter : (words ?? ""),
      );
      expect(button).toHaveAccessibleDescription(more.length ? value : "");
    },
  );

  const correctedRoutes = [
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
  ] as const;

  it.each(correctedRoutes)(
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

  it.each(correctedRoutes)(
    "shows the corrected filters from %s at %s on a phone",
    async (path, search) => {
      visit(path, search, { phone: true });
      expect(
        screen.getByRole("combobox", { name: "Sort by" }),
      ).toHaveTextContent("Most Popular");
      await openPhoneFilters();
      expect(
        screen.getByRole("button", { name: "Genre Horror" }),
      ).toBeVisible();
      expect(
        screen.getByRole("button", {
          name:
            path === "/browse/now-playing"
              ? "Language Japanese"
              : "Language Any",
        }),
      ).toBeVisible();
      if (path === "/browse")
        expect(screen.getByRole("button", { name: "Year Any" })).toBeVisible();
      else expect(screen.queryByRole("button", { name: /^Year / })).toBeNull();
    },
  );

  it("keeps a valid alphabetical address and lets the row change its sort", async () => {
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

async function openPhoneFilters() {
  const user = userEvent.setup();
  const nav = within(screen.getByRole("navigation", { name: "Film filters" }));
  const opener = nav.getByRole("button", { name: /^Filters(?:, \d on)?$/ });
  expect(opener).toHaveAttribute("aria-haspopup", "dialog");
  expect(nav.getAllByRole("button", { hidden: true })).toEqual([opener]);
  await user.click(opener);
  const dialog = await screen.findByRole("dialog", { name: "Filters" });
  expect(dialog).toBeVisible();
  await waitFor(() =>
    expect(
      within(dialog).getByRole("button", { name: /^Genre / }),
    ).toHaveFocus(),
  );
  return user;
}

const steps = [
  {
    initial: "",
    from: "Genre Any",
    choice: "Action",
    checkbox: true,
    to: "Genre Action",
    address: "genres=28",
    request: "genres=28",
  },
  {
    initial: "genres=28,53",
    from: "Genre Action, Thriller",
    choice: "Action",
    checkbox: true,
    to: "Genre Thriller",
    address: "genres=53",
    request: "genres=53",
  },
  {
    initial: "genres=28,53",
    from: "Genre Action, Thriller",
    choice: "Any",
    to: "Genre Any",
    address: "",
    request: "",
  },
  {
    initial: "",
    from: "Year Any",
    choice: "1990s",
    to: "Year 1990s",
    address: "minYear=1990&maxYear=1999",
    request: "release_date_gte=1990-01-01&release_date_lte=1999-12-31",
  },
  {
    initial: "minYear=1990&maxYear=1999",
    from: "Year 1990s",
    choice: "1990s",
    to: "Year Any",
    address: "",
    request: "",
  },
  {
    initial: "",
    from: "Year Any",
    choice: String(current),
    to: `Year ${current}`,
    address: `minYear=${current}&maxYear=${current}`,
    request: `release_date_gte=${current}-01-01&release_date_lte=${current}-12-31`,
  },
  {
    initial: `minYear=${current}&maxYear=${current}`,
    from: `Year ${current}`,
    choice: String(current),
    to: "Year Any",
    address: "",
    request: "",
  },
  {
    initial: "",
    from: "Rating Any",
    choice: "7+",
    to: "Rating 7+",
    address: "minRating=7",
    request: "vote_average_gte=7",
  },
  {
    initial: "minRating=7",
    from: "Rating 7+",
    choice: "7+",
    to: "Rating Any",
    address: "",
    request: "",
  },
  {
    initial: "maxYear=2000",
    from: "Year Through 2000",
    menu: "From year",
    choice: "1995",
    to: "Year 1995–2000",
    address: "minYear=1995&maxYear=2000",
    request: "release_date_gte=1995-01-01&release_date_lte=2000-12-31",
    excluded: "2001",
  },
  {
    initial: "minYear=2005",
    from: "Year Since 2005",
    menu: "To year",
    choice: "2010",
    to: "Year 2005–2010",
    address: "minYear=2005&maxYear=2010",
    request: "release_date_gte=2005-01-01&release_date_lte=2010-12-31",
    excluded: "2004",
  },
  {
    initial: "minYear=1995&maxYear=2010",
    from: "Year 1995–2010",
    menu: "From year",
    choice: "2005",
    typed: true,
    to: "Year 2005–2010",
    address: "minYear=2005&maxYear=2010",
    request: "release_date_gte=2005-01-01&release_date_lte=2010-12-31",
  },
  {
    initial: "minYear=1995&maxYear=2010",
    from: "Year 1995–2010",
    menu: "To year",
    choice: "2005",
    typed: true,
    to: "Year 1995–2005",
    address: "minYear=1995&maxYear=2005",
    request: "release_date_gte=1995-01-01&release_date_lte=2005-12-31",
  },
  {
    initial: "minYear=1995&maxYear=2010",
    from: "Year 1995–2010",
    menu: "From year",
    choice: "Any",
    to: "Year Through 2010",
    address: "maxYear=2010",
    request: "release_date_lte=2010-12-31",
  },
  {
    initial: "minYear=1995&maxYear=2010",
    from: "Year 1995–2010",
    menu: "To year",
    choice: "Any",
    to: "Year Since 1995",
    address: "minYear=1995",
    request: `release_date_gte=1995-01-01&release_date_lte=${current}-12-31`,
  },
  {
    initial: "maxRating=8",
    from: "Rating Up to 8",
    menu: "From rating",
    choice: "5",
    to: "Rating 5–8",
    address: "minRating=5&maxRating=8",
    request: "vote_average_gte=5&vote_average_lte=8",
    excluded: "8.5",
  },
  {
    initial: "minRating=5",
    from: "Rating 5+",
    menu: "To rating",
    choice: "8",
    to: "Rating 5–8",
    address: "minRating=5&maxRating=8",
    request: "vote_average_gte=5&vote_average_lte=8",
    excluded: "4.5",
  },
  {
    initial: "minRating=5&maxRating=8",
    from: "Rating 5–8",
    menu: "From rating",
    choice: "6.5",
    typed: true,
    to: "Rating 6.5–8",
    address: "minRating=6.5&maxRating=8",
    request: "vote_average_gte=6.5&vote_average_lte=8",
  },
  {
    initial: "minRating=5&maxRating=8",
    from: "Rating 5–8",
    menu: "To rating",
    choice: "7.5",
    typed: true,
    to: "Rating 5–7.5",
    address: "minRating=5&maxRating=7.5",
    request: "vote_average_gte=5&vote_average_lte=7.5",
  },
  {
    initial: "minRating=5&maxRating=8",
    from: "Rating 5–8",
    menu: "From rating",
    choice: "Any",
    to: "Rating Up to 8",
    address: "maxRating=8",
    request: "vote_average_lte=8",
  },
  {
    initial: "minRating=5&maxRating=8",
    from: "Rating 5–8",
    menu: "To rating",
    choice: "Any",
    to: "Rating 5+",
    address: "minRating=5",
    request: "vote_average_gte=5",
  },
  {
    initial: "",
    from: "Certification Any",
    choice: "PG",
    checkbox: true,
    to: "Certification PG",
    address: "certifications=PG",
    request: "certification=PG&certification_country=US",
  },
  {
    initial: "certifications=PG",
    from: "Certification PG",
    choice: "R",
    checkbox: true,
    to: "Certification PG, R",
    address: "certifications=PG,R",
    request: "certification=PG|R&certification_country=US",
  },
  {
    initial: "certifications=PG,R",
    from: "Certification PG, R",
    choice: "PG",
    checkbox: true,
    to: "Certification R",
    address: "certifications=R",
    request: "certification=R&certification_country=US",
  },
  {
    initial: "language=fr",
    from: "Language French",
    choice: "Danish",
    to: "Language Danish",
    address: "language=da",
    request: "language=da",
  },
  {
    initial: "language=fr&sortBy=original_title.asc",
    from: "Language French",
    choice: "Any",
    to: "Language Any",
    address: "",
    request: "",
  },
  {
    initial: "genres=28&minYear=1990&maxYear=1999&language=fr",
    from: "Genre Action",
    choice: "Any",
    to: "Genre Any",
    address: "minYear=1990&maxYear=1999&language=fr",
    request:
      "release_date_gte=1990-01-01&release_date_lte=1999-12-31&language=fr",
  },
  {
    initial: "genres=28&minRating=7&language=fr",
    from: "Language French",
    choice: "Any",
    to: "Language Any",
    address: "genres=28&minRating=7",
    request: "genres=28&vote_average_gte=7",
  },
  {
    initial: "genres=28,53",
    from: "Genre Action, Thriller",
    choice: "Comedy",
    checkbox: true,
    to: "Genre Action, Comedy, Thriller",
    address: "genres=28,53,35",
    request: "genres=28,53,35",
  },
  {
    initial: "minYear=1993&maxYear=1995",
    from: "Year 1993–1995",
    choice: "1990s",
    to: "Year 1990s",
    address: "minYear=1990&maxYear=1999",
    request: "release_date_gte=1990-01-01&release_date_lte=1999-12-31",
  },
  {
    initial: "minRating=6&maxRating=8",
    from: "Rating 6–8",
    choice: "7+",
    to: "Rating 7+",
    address: "minRating=7",
    request: "vote_average_gte=7",
  },
  {
    initial: "maxRating=7",
    from: "Rating Up to 7",
    menu: "From rating",
    choice: "7",
    to: "Rating 7",
    address: "minRating=7&maxRating=7",
    request: "vote_average_gte=7&vote_average_lte=7",
  },
  {
    initial: "genres=28",
    from: "Genre Action",
    choice: "Comedy",
    checkbox: true,
    key: " ",
    to: "Genre Action, Comedy",
    address: "genres=28,35",
    request: "genres=28,35",
  },
  {
    initial: "",
    from: "Rating Any",
    choice: "7+",
    key: " ",
    to: "Rating 7+",
    address: "minRating=7",
    request: "vote_average_gte=7",
  },
  {
    initial: "language=fr",
    from: "Language French",
    choice: "Danish",
    key: "{Enter}",
    to: "Language Danish",
    address: "language=da",
    request: "language=da",
  },
];

describe("changing Explore's filters on a phone", () => {
  it.each(steps)(
    "changes $from to $to with $choice",
    async ({
      initial,
      from,
      choice,
      checkbox,
      to,
      address,
      request,
      menu,
      typed,
      excluded,
      key,
    }) => {
      const { arrivals, requests } = visit(
        "/browse",
        initial && `?${initial}`,
        { phone: true },
      );
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      expect(requests).toHaveLength(1);
      const user = await openPhoneFilters();
      await user.click(screen.getByRole("button", { name: from }));
      if (menu) {
        const trigger = screen.getByRole("combobox", { name: menu });
        if (typed) {
          const picks = screen.getByRole("group", { name: from.split(" ")[0] });
          const stops = within(picks).getAllByRole("button").length + 2;
          for (let i = 0; i < stops && !trigger.matches(":focus"); i++)
            await user.tab();
          expect(trigger).toHaveFocus();
          await user.keyboard("{Home}{End}{ArrowLeft}{ArrowRight}");
          expect(trigger).toHaveAttribute("aria-expanded", "false");
          await user.keyboard(choice.slice(0, 1));
        } else {
          await user.click(trigger);
        }
        const list = await screen.findByRole("listbox", { name: menu });
        await waitFor(() => expect(list).toHaveFocus());
        if (typed && choice.length > 1) await user.keyboard(choice.slice(1));
        const option = within(list).getByRole("option", {
          name: choice,
        });
        if (excluded)
          expect(
            within(list).queryByRole("option", { name: excluded }),
          ).toBeNull();
        if (typed) {
          await waitFor(() =>
            expect(list).toHaveAttribute("aria-activedescendant", option.id),
          );
          expect(arrivals).toHaveLength(1);
          expect(requests).toHaveLength(1);
          await user.keyboard("{Enter}");
        } else {
          await user.click(option);
        }
        await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
      } else {
        const group = within(
          screen.getByRole("group", { name: from.split(" ")[0] }),
        );
        const control = group.getByRole(checkbox ? "checkbox" : "button", {
          name: choice,
        });
        if (key) {
          const stops =
            group.getAllByRole("button").length +
            group.queryAllByRole("checkbox").length;
          for (let i = 0; i < stops && !control.matches(":focus"); i++)
            await user.tab();
          expect(control).toHaveFocus();
          await user.keyboard(key);
        } else {
          await user.click(control);
        }
      }

      expect(
        await screen.findByRole("button", { name: to, expanded: true }),
      ).toBeVisible();
      await waitFor(() => expect(requests).toHaveLength(2));
      expect(requests[1]).toEqual({
        page: "1",
        sort_by: "popularity.desc",
        ...Object.fromEntries(new URLSearchParams(request)),
      });
      expect(
        Object.fromEntries(new URLSearchParams(arrivals.at(-1)?.search)),
      ).toEqual(Object.fromEntries(new URLSearchParams(address)));
      await user.click(screen.getByRole("button", { name: /^Show / }));
      if (initial.includes("original_title"))
        expect(
          screen.getByRole("combobox", { name: "Sort by" }),
        ).toHaveTextContent("Most Popular");
    },
  );

  it("counts active filters, keeps an ordinary sort on Clear all and applies a sort from the bar", async () => {
    const { arrivals, requests } = visit(
      "/browse",
      "?genres=28,53&minRating=7&sortBy=release_date.desc",
      { phone: true },
    );
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Filters, 2 on" }),
    ).toHaveTextContent("2");
    const user = await openPhoneFilters();
    const clear = screen.getByRole("button", { name: "Clear all" });
    await user.click(clear);
    for (const name of [
      "Genre",
      "Year",
      "Rating",
      "Certification",
      "Language",
    ]) {
      expect(screen.getByRole("button", { name: `${name} Any` })).toBeVisible();
    }
    expect(clear).toHaveFocus();
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]).toEqual({ page: "1", sort_by: "release_date.desc" });
    expect(arrivals.at(-1)?.search).toBe("?sortBy=release_date.desc");
    await user.click(screen.getByRole("button", { name: /^Show / }));
    expect(
      await screen.findByRole("button", { name: "Filters" }),
    ).toBeVisible();
    const sort = screen.getByRole("combobox", { name: "Sort by" });
    expect(sort).toHaveTextContent("Newest");
    await user.click(sort);
    await user.click(
      await screen.findByRole("option", { name: "Most Popular" }),
    );
    await waitFor(() => expect(sort).toHaveTextContent("Most Popular"));
    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests[2]).toEqual({ page: "1", sort_by: "popularity.desc" });
    expect(arrivals).toHaveLength(3);
    expect(arrivals.at(-1)?.search).toBe("");
  });

  it("clears every filter and resets Alphabetical with one list request", async () => {
    const { arrivals, requests } = visit(
      "/browse",
      "?genres=28&minYear=1990&maxYear=1999&minRating=7&certifications=R&language=fr&sortBy=original_title.asc",
      { phone: true },
    );
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Filters, 5 on" })).toBeVisible();
    const user = await openPhoneFilters();
    const clear = screen.getByRole("button", { name: "Clear all" });
    await user.click(clear);
    for (const name of ["Genre", "Year", "Rating", "Certification", "Language"])
      expect(screen.getByRole("button", { name: `${name} Any` })).toBeVisible();
    expect(clear).toHaveFocus();
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]).toEqual({ page: "1", sort_by: "popularity.desc" });
    expect(arrivals.at(-1)?.search).toBe("");
    await user.click(screen.getByRole("button", { name: /^Show / }));
    expect(
      await screen.findByRole("button", { name: "Filters" }),
    ).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveTextContent(
      "Most Popular",
    );
  });

  it("reuses a fresh list when the choice that changed it is undone", async () => {
    const { arrivals, requests } = visit("/browse", "", {
      phone: true,
      fresh: true,
    });
    expect(
      await screen.findByRole("article", { name: "Movie 1" }),
    ).toBeVisible();
    const user = await openPhoneFilters();
    await user.click(screen.getByRole("button", { name: "Genre Any" }));
    const action = screen.getByRole("checkbox", { name: "Action" });
    await user.click(action);
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]).toEqual({
      page: "1",
      sort_by: "popularity.desc",
      genres: "28",
    });
    expect(action).toBeChecked();
    await user.click(screen.getByRole("button", { name: /^Show / }));
    expect(
      await screen.findByRole("article", { name: "Movie 2" }),
    ).toBeVisible();

    const reopen = await openPhoneFilters();
    await reopen.click(screen.getByRole("button", { name: "Genre Action" }));
    const selected = screen.getByRole("checkbox", { name: "Action" });
    await reopen.click(selected);
    await waitFor(() => expect(selected).not.toBeChecked());
    expect(
      await screen.findByRole("button", { name: "Genre Any", expanded: true }),
    ).toBeVisible();
    expect(arrivals.at(-1)?.search).toBe("");
    await reopen.click(screen.getByRole("button", { name: /^Show / }));
    expect(
      await screen.findByRole("article", { name: "Movie 1" }),
    ).toBeVisible();
    expect(requests).toHaveLength(2);
  });
});

const rowFilters = () =>
  within(screen.getByRole("navigation", { name: "Film filters" }));

describe("the wide filter row", () => {
  it.each(["/browse", "/browse/now-playing", "/browse/upcoming"] as const)(
    "shows the available filters in order on %s",
    async (path) => {
      visit(path, "");
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      expect(rowFilters().getAllByRole("button")).toEqual(
        (path === "/browse"
          ? ["Genre", "Year", "Rating", "Certification", "Language"]
          : ["Genre", "Rating", "Certification", "Language"]
        ).map((name) => rowFilters().getByRole("button", { name })),
      );
      expect(
        rowFilters().queryByRole("spinbutton", { hidden: true }),
      ).toBeNull();
      expect(
        rowFilters().getByRole("combobox", { name: "Sort by" }),
      ).toBeVisible();
    },
  );

  it.each<[string, string, string, string, string, string?]>([
    ["Genre", "", "Science Fiction", "Science Fiction", ""],
    [
      "Genre",
      "genres=878",
      "Thriller",
      "Science Fiction +1",
      "Science Fiction, Thriller",
    ],
    ["Year", "maxYear=2005", "2005", "2005", "", "From year"],
    ["Year", "", "1990s", "1990s", ""],
    ["Year", "", "2025", "Since 2025", "", "From year"],
    ["Year", "", "2025", "Through 2025", "", "To year"],
    ["Year", "minYear=1990", "2005", "1990–2005", "", "To year"],
    ["Rating", "", "7+", "7+", ""],
    ["Rating", "", "5", "Up to 5", "", "To rating"],
    ["Rating", "maxRating=7", "5", "5–7", "", "From rating"],
    ["Rating", "maxRating=7", "7", "7", "", "From rating"],
    ["Certification", "", "PG-13", "PG-13", ""],
    ["Certification", "certifications=PG-13", "R", "PG-13 +1", "PG-13, R"],
    ["Language", "", "Danish", "Danish", ""],
  ])(
    "shows %s with %s when choosing %s",
    async (filter, start, choice, words, description, menu) => {
      const user = userEvent.setup();
      visit("/browse", start ? `?${start}` : "");
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      await user.click(
        rowFilters().getByRole("button", {
          name: new RegExp(`^${filter}(?::|$)`),
        }),
      );
      const popup = await screen.findByRole("dialog", { name: filter });
      if (menu) {
        await user.click(within(popup).getByRole("combobox", { name: menu }));
        await user.click(await screen.findByRole("option", { name: choice }));
      } else {
        await user.click(
          within(popup).getByRole(
            filter === "Genre" || filter === "Certification"
              ? "checkbox"
              : "button",
            { name: choice },
          ),
        );
      }
      const control = await rowFilters().findByRole("button", {
        name: `${filter}: ${words}`,
        expanded: true,
      });
      expect(control).toHaveTextContent(words ?? "");
      expect(control).toHaveAccessibleDescription(description ?? "");
      expect(popup).toBeVisible();
      expect(
        await screen.findByRole("article", { name: "Movie 2" }),
      ).toBeVisible();
    },
  );

  it.each([
    ["?genres=878", "Genre", "Science Fiction", ""],
    [
      "?genres=53,878",
      "Genre",
      "Science Fiction +1",
      "Science Fiction, Thriller",
    ],
    ["?minYear=1990&maxYear=1999", "Year", "1990s", ""],
    ["?minRating=7", "Rating", "7+", ""],
    ["?maxRating=5", "Rating", "Up to 5", ""],
    ["?minRating=5&maxRating=7", "Rating", "5–7", ""],
    ["?minRating=7&maxRating=7", "Rating", "7", ""],
    ["?certifications=PG-13", "Certification", "PG-13", ""],
    ["?certifications=R,PG-13", "Certification", "PG-13 +1", "PG-13, R"],
    ["?language=da", "Language", "Danish", ""],
  ])("shows %s from an address", async (search, filter, words, description) => {
    visit("/browse", search);
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    const control = rowFilters().getByRole("button", {
      name: `${filter}: ${words}`,
    });
    expect(control).toHaveTextContent(words);
    expect(control).toHaveAccessibleDescription(description);
  });

  it("applies a choice to the row, address and films with one request", async () => {
    const user = userEvent.setup();
    const { arrivals, requests } = visit("/browse", "");
    expect(await screen.findByText("1 results", { exact: true })).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(
      rowFilters().queryByRole("button", { name: "Clear all" }),
    ).toBeNull();
    await user.click(rowFilters().getByRole("button", { name: "Genre" }));
    const popup = await screen.findByRole("dialog", { name: "Genre" });
    await user.click(
      within(popup).getByRole("checkbox", { name: "Science Fiction" }),
    );
    expect(
      await rowFilters().findByRole("button", {
        name: "Genre: Science Fiction",
      }),
    ).toBeVisible();
    expect(
      rowFilters().getByRole("button", { name: "Clear all" }),
    ).toBeVisible();
    expect(
      within(popup).getByRole("checkbox", { name: "Science Fiction" }),
    ).toBeChecked();
    expect(
      await screen.findByRole("article", { name: "Movie 2" }),
    ).toBeVisible();
    expect(requests).toEqual([
      { page: "1", sort_by: "popularity.desc" },
      { page: "1", sort_by: "popularity.desc", genres: "878" },
    ]);
    expect(arrivals).toHaveLength(2);
    expect(arrivals[1]?.search).toBe("?genres=878");
  });

  it.each([
    [
      "release_date.desc",
      "?sortBy=release_date.desc",
      "Newest",
      "release_date.desc",
    ],
    ["original_title.asc", "", "Most Popular", "popularity.desc"],
  ])(
    "clears all five from %s in one request and focuses Genre",
    async (sortBy, address, sortWords, requestSort) => {
      const user = userEvent.setup();
      const { arrivals, requests } = visit(
        "/browse",
        `?genres=878&minYear=1990&maxYear=1999&minRating=7&certifications=R&language=fr&sortBy=${sortBy}`,
      );
      expect(
        await screen.findByText("1 results", { exact: true }),
      ).toBeVisible();
      expect(requests).toHaveLength(1);
      await user.click(
        rowFilters().getByRole("button", { name: "Genre: Science Fiction" }),
      );
      const genre = await screen.findByRole("dialog", { name: "Genre" });
      // an open pop-up takes focus a frame later
      await waitFor(() =>
        expect(
          within(genre).getByRole("button", { name: "Any" }),
        ).toHaveFocus(),
      );
      await user.click(rowFilters().getByRole("button", { name: "Clear all" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      for (const name of [
        "Genre",
        "Year",
        "Rating",
        "Certification",
        "Language",
      ])
        expect(rowFilters().getByRole("button", { name })).toBeVisible();
      expect(rowFilters().getByRole("button", { name: "Genre" })).toHaveFocus();
      expect(
        rowFilters().queryByRole("button", { name: "Clear all" }),
      ).toBeNull();
      expect(
        rowFilters().getByRole("combobox", { name: "Sort by" }),
      ).toHaveTextContent(sortWords);
      expect(
        await screen.findByRole("article", { name: "Movie 2" }),
      ).toBeVisible();
      expect(requests).toHaveLength(2);
      expect(requests[1]).toEqual({ page: "1", sort_by: requestSort });
      expect(arrivals.at(-1)?.search).toBe(address);
      // a sort that goes with its language is corrected in place, so Back still takes one step
      expect(arrivals.slice(2).map(({ action }) => action)).not.toContain(
        "PUSH",
      );
    },
  );
});

async function openTabletFilters(user: ReturnType<typeof userEvent.setup>) {
  await user.click(rowFilters().getByRole("button", { name: /^Filters/ }));
  const popup = await screen.findByRole("dialog", { name: "Filters" });
  // an open pop-up takes focus a frame later
  await waitFor(() =>
    expect(
      within(popup).getByRole("button", { name: /^Genre / }),
    ).toHaveFocus(),
  );
  return popup;
}

describe("filters in the tablet bar", () => {
  const names = ["Genre", "Year", "Rating", "Certification", "Language"];

  it("opens the five rows in order, with the first focused", async () => {
    visit("/browse", "", { tablet: true });
    expect(rowFilters().getAllByRole("button")).toEqual([
      rowFilters().getByRole("button", { name: "Filters" }),
    ]);
    expect(
      rowFilters().getByRole("combobox", { name: "Sort by" }),
    ).toBeVisible();
    const user = userEvent.setup();
    const dialog = await openTabletFilters(user);
    const popup = within(dialog);
    expect(popup.getAllByRole("button")).toEqual([
      ...names.map((name) =>
        popup.getByRole("button", { name: `${name} Any`, expanded: false }),
      ),
      popup.getByRole("button", { name: "Clear all" }),
    ]);
    expect(popup.queryByRole("button", { name: "Close" })).toBeNull();
    await waitFor(() =>
      expect(popup.getByRole("button", { name: "Genre Any" })).toHaveFocus(),
    );
    await user.keyboard("{Enter}");
    expect(popup.getByRole("group", { name: "Genre" })).toBeVisible();
    await user.click(popup.getByRole("button", { name: "Year Any" }));
    expect(popup.queryByRole("group", { name: "Genre" })).toBeNull();
    expect(popup.getByRole("group", { name: "Year" })).toBeVisible();
  });

  it.each(["/browse/now-playing", "/browse/upcoming"] as const)(
    "has no Year on %s",
    async (path) => {
      visit(path, "", { tablet: true });
      const popup = within(await openTabletFilters(userEvent.setup()));
      expect(
        popup.getAllByRole("button").map((button) => button.textContent),
      ).toEqual([
        "GenreAny",
        "RatingAny",
        "CertificationAny",
        "LanguageAny",
        "Clear all",
      ]);
    },
  );

  it("applies a choice to the rows, address and films with one request", async () => {
    const { arrivals, requests } = visit("/browse", "", { tablet: true });
    expect(
      await screen.findByRole("article", { name: "Movie 1" }),
    ).toBeVisible();
    const user = userEvent.setup();
    const dialog = await openTabletFilters(user);
    const popup = within(dialog);
    await user.click(popup.getByRole("button", { name: "Genre Any" }));
    const scienceFiction = popup.getByRole("checkbox", {
      name: "Science Fiction",
    });
    await user.click(scienceFiction);
    expect(scienceFiction).toBeChecked();
    expect(
      await popup.findByRole("button", {
        name: "Genre Science Fiction",
        expanded: true,
      }),
    ).toBeVisible();
    expect(
      rowFilters().getByRole("button", { name: "Filters, 1 on" }),
    ).toBeVisible();
    expect(
      await screen.findByRole("article", { name: "Movie 2" }),
    ).toBeVisible();
    expect(requests).toEqual([
      { page: "1", sort_by: "popularity.desc" },
      { page: "1", sort_by: "popularity.desc", genres: "878" },
    ]);
    expect(arrivals.map(({ search }) => search)).toEqual(["", "?genres=878"]);
  });

  it.each([
    [
      "release_date.desc",
      "?sortBy=release_date.desc",
      "Newest",
      "release_date.desc",
    ],
    ["original_title.asc", "", "Most Popular", "popularity.desc"],
  ])(
    "clears every filter from %s in one request and keeps focus on Clear all",
    async (sortBy, address, sortWords, requestSort) => {
      const { arrivals, requests } = visit(
        "/browse",
        `?genres=878&minYear=1990&maxYear=1999&minRating=7&certifications=R&language=fr&sortBy=${sortBy}`,
        { tablet: true },
      );
      expect(
        await screen.findByRole("article", { name: "Movie 1" }),
      ).toBeVisible();
      expect(requests).toHaveLength(1);
      const user = userEvent.setup();
      const dialog = await openTabletFilters(user);
      const popup = within(dialog);
      const clear = popup.getByRole("button", { name: "Clear all" });
      await user.click(clear);
      for (const name of names)
        expect(
          popup.getByRole("button", { name: `${name} Any` }),
        ).toBeVisible();
      expect(clear).toHaveFocus();
      expect(
        rowFilters().getByRole("button", { name: "Filters" }),
      ).toBeVisible();
      expect(
        rowFilters().getByRole("combobox", { name: "Sort by" }),
      ).toHaveTextContent(sortWords);
      expect(
        await screen.findByRole("article", { name: "Movie 2" }),
      ).toBeVisible();
      expect(requests).toHaveLength(2);
      expect(requests[1]).toEqual({ page: "1", sort_by: requestSort });
      expect(arrivals.at(-1)?.search).toBe(address);
      expect(arrivals.slice(2).map(({ action }) => action)).not.toContain(
        "PUSH",
      );
    },
  );
});
