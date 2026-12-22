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
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { homeWindowQuery } from "@/lib/queries";
import { PosterScroller } from "@/components/movie/sections/PosterScroller";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it.each([false, true])(
  "pages by complete cards and respects reduced motion: %s",
  async (reduced) => {
    mockViewport(332, 800);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(316);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1008);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    vi.spyOn(window, "matchMedia").mockImplementation((q) => ({
      ...media,
      media: q,
      matches: q.includes("prefers-reduced-motion") && reduced,
    }));
    const scroll = vi
      .spyOn(HTMLElement.prototype, "scrollTo")
      .mockImplementation(function (
        this: HTMLElement,
        options: ScrollToOptions | number = {},
      ) {
        if (typeof options === "object")
          this.scrollLeft = Math.min(
            options.left ?? 0,
            this.scrollWidth - this.clientWidth,
          );
        fireEvent.scroll(this);
      });
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, () =>
        HttpResponse.json({
          results: Array.from({ length: 4 }, (_, i) =>
            createMockMovieListItem({ tmdb_id: i, title: `Film ${i}` }),
          ),
        }),
      ),
    );
    render(
      <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
    );
    await screen.findByRole("article", { name: "Film 0" });
    expect(
      screen.getByRole("button", { name: "Previous films" }),
    ).toBeDisabled();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Next films" }));
    expect(screen.getByRole("list").scrollLeft).toBe(256);
    expect(scroll).toHaveBeenLastCalledWith({
      left: 256,
      behavior: reduced ? "auto" : "smooth",
    });
    const next = screen.getByRole("button", { name: "Next films" });
    await userEvent.setup().click(next);
    await userEvent.setup().click(next);
    await waitFor(() => expect(next).toBeDisabled());
    expect(screen.getByRole("list").scrollLeft).toBe(692);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Previous films" }));
    expect(screen.getByRole("list").scrollLeft).toBe(512);
  },
);
it("disables both controls when the list fits", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(400);
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json({ results: [createMockMovieListItem()] }),
    ),
  );
  render(
    <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
  );
  await screen.findByRole("article", { name: "Test Movie" });
  expect(screen.getByRole("button", { name: "Previous films" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next films" })).toBeDisabled();
});

it.each([1, 3])(
  "disables Next at the last arrow stop with %s films in 120px",
  async (filmCount) => {
    mockViewport(136, 800);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(120);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(
      filmCount * 138 + (filmCount - 1) * 16,
    );
    vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
      this: HTMLElement,
      options: ScrollToOptions | number = {},
    ) {
      if (typeof options === "object") this.scrollLeft = options.left ?? 0;
      fireEvent.scroll(this);
    });
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, () =>
        HttpResponse.json({
          results: Array.from({ length: filmCount }, (_, i) =>
            createMockMovieListItem({ tmdb_id: i, title: `Film ${i}` }),
          ),
        }),
      ),
    );
    render(
      <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
    );
    const list = await screen.findByRole("list");
    const next = screen.getByRole("button", { name: "Next films" });
    const user = userEvent.setup();
    for (let index = 1; index < filmCount; index++) {
      expect(next).toBeEnabled();
      await user.click(next);
      expect(list.scrollLeft).toBe(index * 154);
    }
    expect(list.scrollLeft).toBe((filmCount - 1) * 154);
    expect(list.scrollWidth - list.clientWidth - list.scrollLeft).toBe(18);
    expect(next).toBeDisabled();
  },
);

const narrowStride = 240 + 16;
const wideStride = (600 - 3 * 16) / 3.25 + 16;
const wideEnd = Math.round(8 * wideStride - 16) - 600;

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
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options === "object")
      this.scrollLeft = Math.min(
        options.left ?? 0,
        this.scrollWidth - this.clientWidth,
      );
    fireEvent.scroll(this);
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, () =>
      HttpResponse.json({
        results: Array.from({ length: 8 }, (_, i) =>
          createMockMovieListItem({ tmdb_id: i, title: `Film ${i}` }),
        ),
      }),
    ),
  );
}

it("ends on the last three complete cards in a narrow row", async () => {
  supplyRowGeometry(() => 600);
  render(
    <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
  );
  await screen.findByRole("article", { name: "Film 0" });
  const next = screen.getByRole("button", { name: "Next films" });
  await userEvent.setup().click(next);
  expect(screen.getByRole("list").scrollLeft).toBeCloseTo(3 * wideStride);
  await userEvent.setup().click(next);
  expect(screen.getByRole("list").scrollLeft).toBeCloseTo(wideEnd);
  expect(next).toBeDisabled();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Previous films" }));
  expect(screen.getByRole("list").scrollLeft).toBeCloseTo(2 * wideStride);
});

it("pages from the actual snapped position after native scrolling", async () => {
  supplyRowGeometry(() => 316);
  render(
    <PosterRowSection title="Films" query={homeWindowQuery("now-playing")} />,
  );
  await screen.findByRole("article", { name: "Film 0" });
  const list = screen.getByRole("list");
  list.scrollLeft = 3 * narrowStride;
  fireEvent.scroll(list);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Next films" }));
  expect(list.scrollLeft).toBe(4 * narrowStride);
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
    const user = userEvent.setup();
    const next = screen.getByRole("button", { name: "Next films" });
    for (let i = 0; i < 7 && !next.hasAttribute("disabled"); i++)
      await user.click(next);
    expect(next).toBeDisabled();
    // a wider row clamps the offset against the old cards before the hook hears of the resize
    width = to;
    act(resize);
    expect(list.scrollLeft).toBeCloseTo(reach());
    expect(next).toBeDisabled();
  },
);

it("draws the supplied line beneath each card", () => {
  const films = [
    createMockMovieListItem({ tmdb_id: 12, title: "Salt March" }),
    createMockMovieListItem({ tmdb_id: 13, title: "Fog Bell" }),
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
