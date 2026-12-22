import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { apiBaseUrl } from "@/config/baseUrls";
import Watchlist from "@/pages/user/Watchlist";
import {
  prepareLibrary,
  renderLibrary,
  scrollLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { dragPoint, supplyDragGeometry } from "@tests/helpers/drag-geometry";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { createMockUserMovieData } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const url = `${apiBaseUrl}/user-movie-data`;
const place = (id: number) => ({ name: `Place of Film ${id} in Next Up` });
const badge = (id: number, position: number) => ({
  name: `${place(id).name}: ${position}`,
});
const moveTo = (position: number) => ({
  id: 1,
  body: { list: "next_up", position },
});

beforeEach(prepareLibrary);

function answerLibrary({
  beforeMove,
  refuseMove = false,
}: {
  beforeMove?: Promise<void>;
  refuseMove?: boolean;
} = {}) {
  const ranked = Array.from({ length: 8 }, (_, index) => {
    const movie = storedFilm(index + 1);
    movie.user_movie_data = createMockUserMovieData({
      ...movie.user_movie_data,
      user_next_up: true,
    });
    return movie;
  });
  const byDateAdded = [storedFilm(9), ...ranked.slice().reverse()];
  const writes: { id: number; body: unknown }[] = [];
  const reads = { placed: 0 };
  server.use(
    http.get(`${url}/movies`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (params.get("sort") === "place" && params.get("next_up") === "true") {
        reads.placed++;
        return libraryMoviesResponse(request, ranked);
      }
      return libraryMoviesResponse(request, byDateAdded);
    }),
    http.put(`${url}/:id/place`, async ({ params, request }) => {
      const id = Number(params.id);
      const body: unknown = await request.json();
      writes.push({ id, body });
      await beforeMove;
      if (refuseMove)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      if (
        typeof body !== "object" ||
        !body ||
        !("list" in body) ||
        body.list !== "next_up" ||
        !("position" in body) ||
        typeof body.position !== "number" ||
        !Number.isInteger(body.position) ||
        body.position < 1
      )
        return HttpResponse.json({ detail: "Invalid place" }, { status: 422 });
      const index = ranked.findIndex((movie) => movie.tmdb_id === id);
      const movie = ranked[index];
      if (!movie)
        return HttpResponse.json({ detail: "Film has left" }, { status: 409 });
      ranked.splice(index, 1);
      ranked.splice(body.position - 1, 0, movie);
      return HttpResponse.json(movie.user_movie_data);
    }),
  );
  return { reads, writes };
}

function supplyRowGeometry(reducedMotion: boolean) {
  const width = reducedMotion ? 316 : 720;
  const stride = reducedMotion ? 256 : 184;
  const fullWidth = 8 * stride - 16;
  mockViewport(reducedMotion ? 332 : 768, 800);
  const media = vi.mocked(window.matchMedia).getMockImplementation();
  if (!media) throw new Error("Viewport media mock is missing");
  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const result = media(query);
    return query === "(prefers-reduced-motion: reduce)"
      ? { ...result, matches: reducedMotion }
      : result;
  });
  const clientWidth = vi
    .spyOn(HTMLElement.prototype, "clientWidth", "get")
    .mockReturnValue(width);
  const scrollWidth = vi
    .spyOn(HTMLElement.prototype, "scrollWidth", "get")
    .mockImplementation(function (this: HTMLElement) {
      const cardWidth = Number.parseFloat(
        this.style.getPropertyValue("--poster-card-width"),
      );
      if (Number.isNaN(cardWidth)) return width;
      const count = within(this).queryAllByRole("listitem").length;
      return Math.max(width, Math.round(count * (cardWidth + 16) - 16));
    });
  const rowScroll = vi
    .spyOn(HTMLElement.prototype, "scrollTo")
    .mockImplementation(function (
      this: HTMLElement,
      options: ScrollToOptions | number = {},
    ) {
      if (typeof options === "object") {
        this.scrollLeft = Math.min(options.left ?? 0, this.scrollWidth - width);
      }
      fireEvent.scroll(this);
    });
  onTestFinished(() => {
    clientWidth.mockRestore();
    scrollWidth.mockRestore();
    rowScroll.mockReset();
  });
  const pageScroll = vi.spyOn(window, "scrollTo");
  const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
  return {
    width,
    end: fullWidth - width,
    stride,
    rowScroll,
    pageScroll,
    scrollIntoView,
  };
}

async function edit(
  user: ReturnType<typeof userEvent.setup>,
  field: HTMLElement,
  value: string,
) {
  await user.clear(field);
  if (value) await user.type(field, value);
}

async function openFirstPlace(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", badge(1, 1)));
  return screen.getByRole("textbox", place(1));
}

function renderWatchlist(viewport = 800, stride?: number) {
  supplyListGeometry(
    { x: viewport },
    stride === undefined ? undefined : { stride, itemSize: stride - 16 },
  );
  renderLibrary(
    <>
      <Watchlist />
      <button>After Watchlist</button>
    </>,
  );
}

async function waitForPool() {
  const pool = await screen.findByRole("grid", { name: "Films" });
  await within(pool).findByRole("article", { name: "Film 9" });
  return pool;
}

it("names each place for its film and list after the read", async () => {
  answerLibrary();
  renderWatchlist();
  const pool = await waitForPool();
  const first = await screen.findByRole("button", badge(1, 1));
  expect(first).toHaveTextContent("1");
  expect(
    within(screen.getByRole("article", { name: "Film 8" })).getByRole(
      "button",
      badge(8, 8),
    ),
  ).toHaveTextContent("8");
  expect(
    within(pool).queryByRole("button", {
      name: /^Place of Film 9 in Next Up: /,
    }),
  ).not.toBeInTheDocument();
});

it.each([
  { motion: "with motion", reduced: false, behavior: "smooth" },
  { motion: "with reduced motion", reduced: true, behavior: "auto" },
])(
  "moves on Enter and scrolls only the row $motion",
  async ({ reduced, behavior }) => {
    const response = gate();
    const { reads, writes } = answerLibrary({ beforeMove: response.wait });
    const { width, stride, end, rowScroll, pageScroll, scrollIntoView } =
      supplyRowGeometry(reduced);
    try {
      renderWatchlist(width, stride);
      const user = userEvent.setup();
      const field = await openFirstPlace(user);
      const row = screen.getByRole("region", { name: "Next Up" });
      const list = within(row).getByRole("list");
      await edit(user, field, "8");
      await waitForPool();
      pageScroll.mockClear();
      await user.keyboard("{Enter}");
      await waitFor(() => {
        expect(
          within(list).getAllByRole("article").at(-1),
        ).toHaveAccessibleName("Film 1");
        expect(list.scrollLeft).toBeCloseTo(end);
      });
      expect(rowScroll).toHaveBeenLastCalledWith(
        expect.objectContaining({ behavior }),
      );
      expect(within(list).getByRole("button", badge(1, 8))).toHaveFocus();
      expect(reads.placed).toBe(1);
      response.release();
      await waitFor(() => expect(reads.placed).toBe(2));
      expect(writes).toEqual([moveTo(8)]);
      expect(pageScroll).not.toHaveBeenCalled();
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      response.release();
    }
  },
);

it("moves past the end to last on blur and leaves focus and scroll where they are", async () => {
  const { reads, writes } = answerLibrary();
  const { width, pageScroll, scrollIntoView } = supplyRowGeometry(false);
  renderWatchlist(width);
  const next = screen.getByRole("button", { name: "After Watchlist" });
  const user = userEvent.setup();
  const field = await openFirstPlace(user);
  await edit(user, field, "1000");
  await waitForPool();
  pageScroll.mockClear();
  await user.click(next);
  await waitFor(() => expect(reads.placed).toBe(2));
  const row = screen.getByRole("region", { name: "Next Up" });
  expect(within(row).getAllByRole("article").at(-1)).toHaveAccessibleName(
    "Film 1",
  );
  expect(field).not.toBeInTheDocument();
  expect(next).toHaveFocus();
  expect(writes).toEqual([moveTo(8)]);
  // a scroll to the film's new place would start two frames after its move
  await act(async () => {
    for (let frame = 0; frame < 3; frame++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  expect(within(row).getByRole("list").scrollLeft).toBe(0);
  expect(pageScroll).not.toHaveBeenCalled();
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it("opens the badge a mouse presses to end an edit that moves its film", async () => {
  const { writes } = answerLibrary();
  const { width } = supplyRowGeometry(false);
  renderWatchlist(width);
  const user = userEvent.setup();
  await edit(user, await openFirstPlace(user), "8");
  await user.pointer({
    keys: "[MouseLeft>]",
    target: screen.getByRole("button", badge(2, 2)),
  });
  // the first film's move takes the second to place 1 under the pointer
  const field = await screen.findByRole("textbox", place(2));
  await waitFor(() => expect(field).toHaveValue("1"));
  expect(field).toHaveFocus();
  await waitFor(() => expect(writes).toEqual([moveTo(8)]));
  await user.keyboard("3{Enter}");
  await waitFor(() =>
    expect(writes).toEqual([
      moveTo(8),
      { id: 2, body: { list: "next_up", position: 3 } },
    ]),
  );
});

it.each([
  { by: "a mouse press", keys: "[MouseLeft]" },
  { by: "a tap", keys: "[TouchA]" },
])(
  "keeps a cut card's field in the row when $by on its badge ends an edit that moves its film",
  async ({ keys }) => {
    const { reads } = answerLibrary();
    const { width, stride, rowScroll } = supplyRowGeometry(true);
    renderWatchlist(width, stride);
    const user = userEvent.setup();
    await edit(user, await openFirstPlace(user), "8");
    const list = within(
      screen.getByRole("region", { name: "Next Up" }),
    ).getByRole("list");
    rowScroll.mockClear();
    await user.pointer({
      keys,
      target: screen.getByRole("button", badge(2, 2)),
    });
    const field = await screen.findByRole("textbox", place(2));
    await waitFor(() => expect(field).toHaveValue("1"));
    expect(field).toHaveFocus();
    // the film's new place is the row's start
    await waitFor(() => {
      expect(rowScroll).toHaveBeenCalled();
      expect(list.scrollLeft).toBe(0);
    });
    // wait for the save's read before the next test installs its own handlers
    await waitFor(() => expect(reads.placed).toBe(2));
  },
);

it("keeps the control reached by Tab in view when its ranked film moves", async () => {
  const { reads } = answerLibrary();
  const { width, stride, end, pageScroll } = supplyRowGeometry(false);
  renderWatchlist(width, stride);
  const row = await screen.findByRole("region", { name: "Next Up" });
  const list = within(row).getByRole("list");
  const rect = vi
    .mocked(Element.prototype.getBoundingClientRect)
    .getMockImplementation();
  if (!rect) throw new Error("List geometry mock is missing");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.getAttribute("aria-label") !== "Actions for Film 1")
        return rect.call(this);
      /* eslint-disable testing-library/no-node-access -- jsdom needs the control's box to follow its item's position */
      const index = Array.from(list.children).findIndex(
        (item) => item === this.closest("li"),
      );
      /* eslint-enable testing-library/no-node-access */
      return new DOMRect(30 + index * stride - list.scrollLeft, 30, 32, 32);
    },
  );
  const user = userEvent.setup();
  const field = await openFirstPlace(user);
  await edit(user, field, "8");
  await waitForPool();
  const pagePosition = 150;
  await scrollLibrary(pagePosition);
  pageScroll.mockImplementation(
    (options: ScrollToOptions | number, y?: number) => {
      const top = typeof options === "number" ? y : options.top;
      Object.defineProperty(window, "scrollY", {
        configurable: true,
        value: top,
      });
    },
  );
  await user.tab();
  await waitFor(() => {
    expect(within(list).getByRole("button", badge(1, 8))).toHaveTextContent(
      "8",
    );
    const next = within(list).getByRole("button", {
      name: "Actions for Film 1",
    });
    expect(list.scrollLeft).toBe(end);
    expect(next).toHaveFocus();
    expect(next.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      list.getBoundingClientRect().left,
    );
    expect(next.getBoundingClientRect().right).toBeLessThanOrEqual(
      list.getBoundingClientRect().right,
    );
  });
  await waitFor(() => expect(reads.placed).toBe(2));
  expect(window.scrollY).toBe(pagePosition);
});

it("shows the film's place from the read after a refused move", async () => {
  const response = gate();
  const { writes } = answerLibrary({
    beforeMove: response.wait,
    refuseMove: true,
  });
  try {
    renderWatchlist();
    const user = userEvent.setup();
    const field = await openFirstPlace(user);
    await edit(user, field, "3");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("button", badge(2, 1))).toBeVisible();
    expect(screen.getByRole("button", badge(1, 3))).toHaveFocus();
    response.release();
    expect(await screen.findByRole("button", badge(1, 1))).toHaveFocus();
    expect(screen.getByRole("button", badge(2, 2))).toBeVisible();
    expect(writes).toEqual([moveTo(3)]);
  } finally {
    response.release();
  }
});

it("makes no second move when the visitor leaves the badge after Enter", async () => {
  const response = gate();
  const { reads, writes } = answerLibrary({ beforeMove: response.wait });
  try {
    renderWatchlist();
    const user = userEvent.setup();
    const field = await openFirstPlace(user);
    await edit(user, field, "3");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(writes).toEqual([moveTo(3)]));
    expect(await screen.findByRole("button", badge(1, 3))).toHaveFocus();
    const next = screen.getByRole("button", { name: "After Watchlist" });
    await user.click(next);
    expect(next).toHaveFocus();
    response.release();
    // the list is read after all moves for it have settled
    await waitFor(() => expect(reads.placed).toBe(2));
    expect(screen.getByRole("button", badge(1, 3))).toBeVisible();
    expect(next).toHaveFocus();
    expect(writes).toEqual([moveTo(3)]);
  } finally {
    response.release();
  }
});

it.each([
  { label: "an empty field", value: "", key: "{Enter}" },
  { label: "zero", value: "0", key: "{Enter}" },
  { label: "a negative", value: "-2", key: "{Enter}" },
  { label: "a fraction", value: "2.5", key: "{Enter}" },
  { label: "a word", value: "last", key: "{Enter}" },
  { label: "an unchanged place", value: "1", key: "{Enter}" },
  { label: "a draft canceled with Escape", value: "3", key: "{Escape}" },
  {
    label: "an untouched field canceled with Escape",
    value: null,
    key: "{Escape}",
  },
  {
    label: "an untouched field left for another control",
    value: null,
    key: "{Tab}",
  },
])("restores $label without saving", async ({ value, key }) => {
  const { reads, writes } = answerLibrary();
  renderWatchlist();
  const user = userEvent.setup();
  const field = await openFirstPlace(user);
  if (value !== null) await edit(user, field, value);
  await user.keyboard(key);
  const restored = screen.getByRole("button", badge(1, 1));
  expect(field).not.toBeInTheDocument();
  if (key === "{Tab}")
    expect(
      screen.getByRole("button", { name: "Actions for Film 1" }),
    ).toHaveFocus();
  else expect(restored).toHaveFocus();
  const next = screen.getByRole("button", { name: "After Watchlist" });
  await user.click(next);
  expect(next).toHaveFocus();

  // a valid move for the same film must pass through its queue before the read
  await edit(user, await openFirstPlace(user), "3");
  await user.keyboard("{Enter}");
  await waitFor(() => expect(reads.placed).toBeGreaterThan(1));
  await waitFor(() => expect(writes).toContainEqual(moveTo(3)));
  expect(writes).toEqual([moveTo(3)]);
});

it("drops a film in Next Up immediately and reads the order after one move", async () => {
  const response = gate();
  const { reads, writes } = answerLibrary({ beforeMove: response.wait });
  mockViewport(768, 800);
  try {
    renderWatchlist();
    await screen.findByRole("button", badge(1, 1));
    const row = screen.getByRole("region", { name: "Next Up" });
    const list = within(row).getByRole("list");
    supplyDragGeometry(list, "x");
    const film = within(list).getByRole("article", { name: "Film 1" });
    fireEvent.pointerDown(film, dragPoint("x", 40));
    fireEvent.pointerMove(list, dragPoint("x", 240));
    fireEvent.pointerUp(list, dragPoint("x", 240));
    await waitFor(() =>
      expect(within(list).getAllByRole("article")[2]).toHaveAccessibleName(
        "Film 1",
      ),
    );
    expect(reads.placed).toBe(1);
    response.release();
    await waitFor(() => expect(reads.placed).toBe(2));
    expect(within(list).getAllByRole("article")[2]).toHaveAccessibleName(
      "Film 1",
    );
    expect(writes).toEqual([moveTo(3)]);
  } finally {
    response.release();
  }
});

it("reveals and focuses the badge after leaving the field without another focused control", async () => {
  const { width, stride, end } = supplyRowGeometry(false);
  answerLibrary();
  renderWatchlist(width, stride);
  const user = userEvent.setup();
  const field = await openFirstPlace(user);
  await edit(user, field, "8");
  act(() => field.blur());
  const row = screen.getByRole("region", { name: "Next Up" });
  const list = within(row).getByRole("list");
  expect(await within(list).findByRole("button", badge(1, 8))).toHaveFocus();
  await waitFor(() => expect(list.scrollLeft).toBe(end));
});
