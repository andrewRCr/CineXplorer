import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { Link, Outlet, RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import type {
  BackState,
  Landing,
  StepPlace,
} from "@/components/navigation/backSteps";
import { apiBaseUrl } from "@/config/baseUrls";
import { movieDetailQuery } from "@/lib/queries";
import MovieDetail from "@/pages/movie/MovieDetail";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { rowOffsetsAtFocus } from "@tests/helpers/rowOffsetsAtFocus";
import { TestProviders } from "@tests/helpers/test-providers";
import { mockViewport } from "@tests/helpers/viewport";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const ada = { id: 71, name: "Ada Marlow" };
const nell = { id: 72, name: "Nell Reed" };
const emil = { id: 73, name: "Emil Vale" };
const people = Array.from({ length: 8 }, (_, i) => ({
  id: 80 + i,
  name: `Credit ${i + 1}`,
}));
const movie = createMockMovieDetail({
  tmdb_id: 41,
  title: "Low Tide",
  poster_path: "/low-tide.jpg",
  cast: [ada, nell, ...people],
  crew: [
    { ...ada, job: "Director" },
    { ...nell, job: "Director" },
    { ...emil, job: "Writer" },
    ...people.map((person) => ({ ...person, job: "Editor" })),
  ],
});
const steps: BackState["steps"] = [
  {
    address: "/person/70?from=browse",
    name: "Rae Gray",
    link: { place: "films", id: 41 },
    top: 220,
  },
];
const savedTop = 180;
const linkTop = 850;
const linkHeight = 40;

function show(state: BackState, cached = false) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthContextProvider>
            <Outlet />
            <footer>
              <Link to="/movie/41?from=search">Same film from search</Link>
            </footer>
          </AuthContextProvider>
        ),
        children: [
          { path: "/movie/:id", element: <MovieDetail /> },
          { path: "/person/:id", element: <h1>Earlier person</h1> },
        ],
      },
    ],
    {
      initialEntries: [
        { pathname: "/movie/41", search: "?from=browse", state },
      ],
    },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (cached) client.setQueryData(movieDetailQuery(41).queryKey, movie);
  const view = render(
    <TestProviders>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </TestProviders>,
    { reactStrictMode: true },
  );
  return { ...view, router };
}

function landing(place: StepPlace, id: number, top = savedTop): BackState {
  return { steps, landing: { link: { place, id }, top } satisfies Landing };
}

const backName = { name: "Back to Rae Gray" };
const back = () => screen.getByRole("link", backName);
const heading = () =>
  screen.findByRole("heading", { name: movie.title, level: 1 });

function holdFilm() {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/41`, async () => {
      await held;
      return HttpResponse.json(movie);
    }),
  );
  return release;
}

async function afterLayout() {
  await act(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  mockViewport(1280, 900, false);
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal("scrollY", 1200);
  vi.stubGlobal("pageYOffset", 1200);
  measuredCollectionGeometry();

  // synthetic boxes move with the window and, in a row, with the list's scroll offset
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this instanceof HTMLUListElement) return new DOMRect(0, 0, 384, 200);
      if (this instanceof HTMLLIElement) {
        // eslint-disable-next-line testing-library/no-node-access
        const list = this.parentElement;
        if (list) {
          // eslint-disable-next-line testing-library/no-node-access
          const index = Array.from(list.children).indexOf(this);
          return new DOMRect(
            index * 128 + 8 - list.scrollLeft,
            linkTop - window.scrollY,
            112,
            linkHeight,
          );
        }
      }
      return new DOMRect(0, linkTop - window.scrollY, 384, linkHeight);
    },
  );
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options?: number | ScrollToOptions,
  ) {
    if (typeof options === "object" && options.behavior === "instant")
      this.scrollLeft = options.left ?? this.scrollLeft;
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/41`, () => HttpResponse.json(movie)),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([false, true])(
  "spends the incoming landing and keeps its steps with cached data %s",
  async (cached) => {
    const release = cached ? undefined : holdFilm();
    const user = userEvent.setup();
    const view = show(landing("directors", ada.id), cached);

    if (cached) expect(window.scrollY).toBe(1200);
    await waitFor(() =>
      expect(view.router.state.location.state).toEqual({ steps }),
    );
    expect(back()).toHaveAttribute("href", steps[0]?.address);
    if (!cached) {
      expect(
        screen.queryByRole("heading", { name: movie.title }),
      ).not.toBeInTheDocument();
      expect(window.scrollY).toBe(0);
    }
    release?.();
    await heading();
    await waitFor(() => expect(window.scrollY).toBe(linkTop - savedTop));
    view.unmount();

    show({ steps }, cached);
    await heading();
    expect(window.scrollY).toBe(0);
    await user.click(back());
    expect(
      await screen.findByRole("heading", { name: "Earlier person" }),
    ).toBeVisible();
  },
);

it.each([
  { place: "directors", person: ada, region: undefined },
  { place: "writers", person: emil, region: "Film credits" },
  { place: "stars", person: ada, region: "Film credits" },
  { place: "cast", person: people[5], region: "Cast" },
  { place: "crew", person: people[5], region: "Crew" },
] as const)(
  "focuses the $place link at its earlier height",
  async ({ place, person, region }) => {
    if (!person) throw new Error("Expected a credit fixture");
    const offsets = rowOffsetsAtFocus();
    show(landing(place, person.id), true);
    await heading();
    const link = region
      ? within(screen.getByRole("region", { name: region })).getByRole("link", {
          name: person.name,
        })
      : screen.getAllByRole("link", { name: person.name })[0];
    await waitFor(() => expect(link).toHaveFocus());
    expect(link?.getBoundingClientRect().top).toBe(savedTop);
    if (region === "Cast" || region === "Crew") {
      const row = within(screen.getByRole("region", { name: region }));
      const list = row.getByRole("list");
      expect(list.scrollLeft).toBeGreaterThan(0);
      // the row is in place before focus arrives, and stays there
      expect(offsets).toEqual([list.scrollLeft]);
      const item = row.getAllByRole("listitem")[place === "cast" ? 7 : 8];
      expect(item?.getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
      expect(item?.getBoundingClientRect().right).toBeLessThanOrEqual(384);
    }
  },
);

it("uses the first other link when the credit line drops the name", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(384);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.tagName === "P" &&
        this.textContent.startsWith("Directed by") &&
        this.textContent.includes(nell.name)
        ? 500
        : 384;
    },
  );
  show(landing("directors", nell.id), true);
  const band = within(
    await screen.findByRole("region", { name: "Film credits" }),
  );
  await waitFor(() =>
    expect(band.getByRole("link", { name: nell.name })).toHaveFocus(),
  );
  expect(window.scrollY).toBe(linkTop - savedTop);
});

it("opens at the top if there is no link to the person", async () => {
  show(landing("cast", 700), true);
  await heading();
  await afterLayout();
  expect(window.scrollY).toBe(0);
  expect(document.body).toHaveFocus();
});

it.each([
  { old: -30, height: 900, expected: 64 },
  { old: 950, height: 900, expected: 848 },
  { old: 400, height: 100, expected: 64 },
])(
  "clamps a saved height of $old within the link's scroll margins in a $height px window",
  async ({ old, height, expected }) => {
    vi.stubGlobal("innerHeight", height);
    render(
      <style>{`a[data-step-place] {
      scroll-margin-top: 64px !important;
      scroll-margin-bottom: 12px !important;
    }`}</style>,
    );
    show(landing("directors", ada.id, old), true);
    const director = (
      await screen.findAllByRole("link", { name: ada.name })
    )[0];
    await waitFor(() => expect(director).toHaveFocus());
    expect(director?.getBoundingClientRect().top).toBe(expected);
  },
);

it.each(["back link", "footer"])(
  "leaves the scroll and focus alone when the visitor focuses the %s while loading",
  async (place) => {
    const release = holdFilm();
    const user = userEvent.setup();
    show(landing("directors", ada.id));
    expect(window.scrollY).toBe(0);
    await user.tab();
    if (place === "footer") await user.tab();
    const focused = () =>
      place === "footer"
        ? screen.getByRole("link", { name: "Same film from search" })
        : back();
    expect(focused()).toHaveFocus();
    window.scrollTo(0, 360);

    release();
    await heading();
    await afterLayout();

    expect(focused()).toHaveFocus();
    expect(window.scrollY).toBe(360);
  },
);

it("doesn't land when the visitor moves focus and then clicks away while loading", async () => {
  const release = holdFilm();
  const user = userEvent.setup();
  show(landing("directors", ada.id));
  await user.tab();
  expect(back()).toHaveFocus();
  await user.click(document.body);
  expect(document.body).toHaveFocus();
  window.scrollTo(0, 360);

  release();
  await heading();
  await afterLayout();

  expect(document.body).toHaveFocus();
  expect(window.scrollY).toBe(360);
});

it("leaves the page where the visitor scrolls after landing, through image failure and a second address", async () => {
  const user = userEvent.setup();
  show(landing("directors", ada.id), true);
  const director = (await screen.findAllByRole("link", { name: ada.name }))[0];
  await waitFor(() => expect(director).toHaveFocus());
  window.scrollTo(0, 415);
  const poster = screen.getByRole("img", { name: `Poster for ${movie.title}` });
  fireEvent.error(poster);
  expect(poster).not.toBeInTheDocument();
  await afterLayout();
  expect(window.scrollY).toBe(415);
  expect(director).toHaveFocus();

  await user.click(screen.getByRole("link", { name: "Same film from search" }));
  expect(screen.getByRole("link", { name: "Back to Results" })).toHaveAttribute(
    "href",
    "/search",
  );
  expect(window.scrollY).toBe(415);
});
