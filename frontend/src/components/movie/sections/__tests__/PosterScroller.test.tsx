import { afterEach, it, expect, vi } from "vitest";
import {
  act,
  within,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@tests/helpers/test-renderer";
import { mockViewport } from "@tests/helpers/viewport";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import {
  createMockCatalogueFilm,
  createMockMoviePage,
} from "@tests/mocks/movieData";
import { homeWindowQuery } from "@/lib/queries";
import { PosterScroller } from "@/components/movie/sections/PosterScroller";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function rowOfFilms(count: number) {
  return createMockMoviePage(
    Array.from({ length: count }, (_, i) =>
      createMockCatalogueFilm({ tmdb_id: i + 1, title: `Film ${i}` }),
    ),
  );
}

function renderDesktopPagingRow(viewportWidth = 768, reduced = true) {
  const viewport = mockViewport(viewportWidth, 800);
  const matchViewport = vi.mocked(window.matchMedia).getMockImplementation();
  if (matchViewport)
    vi.mocked(window.matchMedia).mockImplementation((query) => {
      const media = matchViewport(query);
      return query === "(prefers-reduced-motion: reduce)"
        ? { ...media, matches: reduced }
        : media;
    });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(720);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1640);
  let finishScroll = () => {};
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options !== "object") return;
    const move = () => {
      this.scrollLeft = Math.min(options.left ?? 0, 920);
      fireEvent.scroll(this);
    };
    if (options.behavior === "smooth") finishScroll = move;
    else move();
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(rowOfFilms(9)),
    ),
  );
  render(
    <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
  );
  return { viewport, finishPaging: () => finishScroll() };
}

const previousFilms = { name: "Previous films" };
const nextFilms = { name: "Next films" };

it.each([false, true])(
  "pages by complete cards with arrows only on edges with more films (reduced motion: %s)",
  async (reduced) => {
    const { finishPaging } = renderDesktopPagingRow(768, reduced);
    const list = await screen.findByRole("list");
    const user = userEvent.setup();
    const next = screen.getByRole("button", nextFilms);
    expect(screen.queryByRole("button", previousFilms)).not.toBeInTheDocument();
    await user.click(next);
    expect(list.scrollLeft).toBe(reduced ? 736 : 0);
    finishPaging();
    expect(list.scrollLeft).toBe(736);
    expect(screen.getByRole("button", previousFilms)).toBeVisible();
    expect(screen.getByRole("button", nextFilms)).toBeVisible();

    await user.click(next);
    finishPaging();
    expect(list.scrollLeft).toBe(920);
    expect(screen.queryByRole("button", nextFilms)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", previousFilms));
    finishPaging();
    expect(list.scrollLeft).toBe(184);
  },
);

it("shows no arrows below md with films in both directions", async () => {
  renderDesktopPagingRow(767);
  const list = await screen.findByRole("list");
  list.scrollLeft = 368;
  fireEvent.scroll(list);
  expect(screen.queryByRole("button", previousFilms)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", nextFilms)).not.toBeInTheDocument();
});

it("hands keyboard focus to the first whole film when Next reaches the end", async () => {
  supplyListGeometry({ x: 720 }, { stride: 184, itemSize: 168 });
  renderDesktopPagingRow();
  const list = await screen.findByRole("list");
  screen.getByRole("button", nextFilms).focus();
  await userEvent.setup().keyboard("{Enter}{Enter}");
  await waitFor(() =>
    expect(within(list).getByRole("link", { name: "Film 5" })).toHaveFocus(),
  );
  expect(list).toHaveAccessibleName("Films");
  expect(list.scrollLeft).toBe(920);
  expect(screen.queryByRole("button", nextFilms)).not.toBeInTheDocument();
});

it("hands focus to the first film when its focused arrow disappears below md", async () => {
  supplyListGeometry({ x: 720 }, { stride: 184, itemSize: 168 });
  const { viewport } = renderDesktopPagingRow();
  const list = await screen.findByRole("list");
  screen.getByRole("button", nextFilms).focus();
  viewport.resize(767, 800);
  await waitFor(() =>
    expect(within(list).getByRole("link", { name: "Film 0" })).toHaveFocus(),
  );
  expect(screen.queryByRole("button", nextFilms)).not.toBeInTheDocument();
});

it("hides both desktop arrows when the list fits", async () => {
  mockViewport(768, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(720);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(720);
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(createMockMoviePage([createMockCatalogueFilm()])),
    ),
  );
  render(
    <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
  );
  await screen.findByRole("article", { name: "Test Movie" });
  expect(screen.queryByRole("button", previousFilms)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", nextFilms)).not.toBeInTheDocument();
});

const narrowStride = 240 + 16;
const wideStride = (600 - 3 * 16) / 3.25 + 16;

function supplyRowGeometry(width: () => number) {
  mockViewport(616, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    width,
  );
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return Math.round(
        within(this).queryAllByRole("listitem", { hidden: true }).length *
          (width() === 316 ? narrowStride : wideStride) -
          16,
      );
    },
  );
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json(rowOfFilms(8)),
    ),
  );
}

it("pages from the actual snapped position after native scrolling", async () => {
  renderDesktopPagingRow();
  const list = await screen.findByRole("list", { name: "Films" });
  list.scrollLeft = 184;
  fireEvent.scroll(list);
  await userEvent.setup().click(screen.getByRole("button", nextFilms));
  expect(list.scrollLeft).toBe(920);
});

it.each([
  [316, 600],
  [345, 459],
  [459, 345],
  [600, 316],
  // three cards across become two of the same width
  [594, 410],
])(
  "keeps a row on its final page as it resizes from %ipx to %ipx",
  async (from, to) => {
    let width = from;
    let resize = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class implements ResizeObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
        constructor(callback: ResizeObserverCallback) {
          resize = () => callback([], this);
        }
      },
    );
    supplyRowGeometry(() => width);
    render(
      <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
    );
    await screen.findByRole("article", { name: "Film 0" });
    const list = screen.getByRole("list");
    // the browser keeps the offset inside the row's content as it stands, clamping it as the row or its cards resize
    const content = () =>
      Math.round(
        8 *
          (Number.parseFloat(
            list.style.getPropertyValue("--poster-card-width"),
          ) +
            16) -
          16,
      );
    const reach = () => Math.max(0, content() - width);
    let offset = list.scrollLeft;
    vi.spyOn(list, "scrollWidth", "get").mockImplementation(content);
    vi.spyOn(list, "scrollLeft", "get").mockImplementation(() =>
      Math.min(offset, reach()),
    );
    vi.spyOn(list, "scrollLeft", "set").mockImplementation((left) => {
      offset = Math.min(left, reach());
    });
    list.scrollLeft = reach();
    fireEvent.scroll(list);
    // a wider row clamps the offset against the old cards before the hook hears of the resize
    width = to;
    act(resize);
    expect(list.scrollLeft).toBeCloseTo(reach());
    expect(screen.queryByRole("button", nextFilms)).not.toBeInTheDocument();
  },
);

it("draws the supplied line beneath each card", () => {
  const films = [
    createMockCatalogueFilm({ tmdb_id: 12, title: "Salt March" }),
    createMockCatalogueFilm({ tmdb_id: 13, title: "Fog Bell" }),
  ];

  render(
    <PosterScroller
      films={films}
      listRef={null}
      underCard={(film) => <span>Credit for {film.title}</span>}
    />,
  );

  const items = screen.getAllByRole("listitem");
  for (const [index, film] of films.entries()) {
    const element = items[index];
    if (!element) throw new Error(`Missing item for ${film.title}`);
    const item = within(element);
    const card = item.getByRole("article", { name: film.title });
    const line = item.getByText(`Credit for ${film.title}`);
    expect(card).not.toContainElement(line);
    expect(card).toAppearBefore(line);
    expect(line).toBeVisible();
  }
});
