import {
  expectPictureSize,
  expectWaitingPicture,
} from "@tests/helpers/picture";
import { ChakraProvider } from "@chakra-ui/react";
import { OrderedListPickerRow } from "@/components/movie/library/OrderedListPickerRow";
import { styleSystem } from "@tests/helpers/theme-styles";
import { useRef, useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { ArrangeMovieListDialog } from "@/components/movie/library/ArrangeMovieListDialog";
import { apiBaseUrl } from "@/config/baseUrls";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import Watchlist from "@/pages/user/Watchlist";
import { isRecord } from "@/utilities/typeGuards";
import { dragPoint, supplyDragGeometry } from "@tests/helpers/drag-geometry";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { mockViewport } from "@tests/helpers/viewport";
import {
  supplyListGeometry,
  watchForControlMount,
} from "@tests/helpers/list-geometry";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import {
  createMockMovieListItem,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const url = `${apiBaseUrl}/user-movie-data`;
const lists = [
  {
    kind: "next_up",
    name: "Next Up",
    filter: "next_up",
    flag: "user_next_up",
    remove: (id: number) => `Move Film ${id} out of Next Up`,
    width: 1024,
    pointer: "mouse",
  },
  {
    kind: "favorites",
    name: "Favorites",
    filter: "favorite",
    flag: "user_favorite",
    remove: (id: number) => `Remove Film ${id} from Favorites`,
    width: 390,
    pointer: "touch",
  },
] as const;
type List = (typeof lists)[number];
const [nextUp, favorites] = lists;
const arrange = { name: "Arrange", exact: true };
const place = (id: number, list: List) => ({
  name: `Place of Film ${id} in ${list.name}`,
});

beforeEach(prepareLibrary);
afterEach(() => act(() => toaster.remove()));

function answerLibrary(
  list: List,
  count: number,
  {
    beforeMove,
    beforeRemovalRead,
    failOrderedRead,
  }: {
    beforeMove?: Promise<void>;
    beforeRemovalRead?: {
      started: boolean;
      response: ReturnType<typeof gate>;
    };
    failOrderedRead?: number;
  } = {},
) {
  const films = Array.from({ length: count + 1 }, (_, index) => {
    const movie = storedFilm(index + 1);
    return {
      ...movie,
      poster_path: `/poster-${movie.tmdb_id}.jpg`,
      user_movie_data: createMockUserMovieData({
        ...movie.user_movie_data,
        [list.flag]: index < count,
      }),
    };
  });
  const ranked = films.slice(0, count);
  const moveWrites: { id: number; body: unknown }[] = [];
  const saves: { id: number; body: unknown }[] = [];
  let orderedReads = 0;
  server.use(
    http.get(`${url}/movies`, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (
        params.get("sort") === "place" &&
        params.get(list.filter) === "true"
      ) {
        orderedReads++;
        if (saves.length && beforeRemovalRead) {
          beforeRemovalRead.started = true;
          await beforeRemovalRead.response.wait;
        }
        if (orderedReads === failOrderedRead)
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        return libraryMoviesResponse(request, ranked);
      }
      return libraryMoviesResponse(request, films);
    }),
    http.put(`${url}/:id/place`, async ({ params, request }) => {
      const id = Number(params.id);
      const body: unknown = await request.json();
      moveWrites.push({ id, body });
      await beforeMove;
      if (
        typeof body !== "object" ||
        !body ||
        !("list" in body) ||
        body.list !== list.kind ||
        !("position" in body) ||
        typeof body.position !== "number" ||
        !Number.isInteger(body.position) ||
        body.position < 1
      )
        return HttpResponse.json({ detail: "Invalid place" }, { status: 422 });
      const index = ranked.findIndex((film) => film.tmdb_id === id);
      const movie = ranked[index];
      if (!movie)
        return HttpResponse.json({ detail: "Film has left" }, { status: 409 });
      ranked.splice(index, 1);
      ranked.splice(body.position - 1, 0, movie);
      return HttpResponse.json(movie.user_movie_data);
    }),
    http.patch(`${url}/:id`, async ({ params, request }) => {
      const id = Number(params.id);
      const body: unknown = await request.json();
      saves.push({ id, body });
      const movie = films.find((film) => film.tmdb_id === id);
      if (!movie)
        return HttpResponse.json({ detail: "Unknown film" }, { status: 404 });
      if (!isRecord(body) || body[list.flag] !== false)
        return HttpResponse.json(
          { detail: "Invalid removal" },
          { status: 422 },
        );
      const before = movie.user_movie_data;
      movie.user_movie_data = { ...before, [list.flag]: false };
      const index = ranked.indexOf(movie);
      if (index !== -1) ranked.splice(index, 1);
      return HttpResponse.json(mockMovieSave(movie.user_movie_data, before));
    }),
  );
  return {
    moveWrites,
    saves,
    orderedReads: () => orderedReads,
    addFilmToList: (id: number) => {
      const film = films.find((movie) => movie.tmdb_id === id);
      if (!film) throw new Error("Missing film to add");
      film.user_movie_data[list.flag] = true;
      ranked.push(film);
    },
  };
}

function FavoritesArrange() {
  const read = useOrderedMovieList("favorites");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      {(read.data?.results?.length ?? 0) >= 2 && (
        <button ref={trigger} onClick={() => setOpen(true)}>
          Arrange
        </button>
      )}
      <ArrangeMovieListDialog
        list="favorites"
        read={read}
        open={open}
        onOpenChange={setOpen}
        finalFocusEl={() => trigger.current}
      />
    </>
  );
}

async function openArrange(
  list: List,
  viewport = 800,
  system?: typeof styleSystem,
) {
  const geometry = supplyListGeometry({ x: 800, y: viewport });
  mockViewport(list.width, 800);
  const page = (
    <>
      {list.kind === "next_up" ? <Watchlist /> : <FavoritesArrange />}
      <Toaster />
    </>
  );
  renderLibrary(
    system ? <ChakraProvider value={system}>{page}</ChakraProvider> : page,
  );
  const user = userEvent.setup();
  const opener = await screen.findByRole("button", arrange);
  await user.click(opener);
  const dialog = await screen.findByRole("dialog", {
    name: `Arrange ${list.name}`,
  });
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Done" })).toHaveFocus(),
  );
  return { dialog, opener, user, geometry };
}

async function afterRevealFrames() {
  await act(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

function expectOrder(dialog: HTMLElement, list: List, ids: number[]) {
  const fields = within(dialog).getAllByRole("textbox");
  expect(fields).toHaveLength(ids.length);
  ids.forEach((id, index) => {
    expect(fields[index]).toHaveAccessibleName(place(id, list).name);
    expect(fields[index]).toHaveValue(String(index + 1));
  });
}

const nextUpBadge = (id: number, position: number) => ({
  name: `${place(id, nextUp).name}: ${position}`,
});

function grip(row: HTMLElement) {
  // eslint-disable-next-line testing-library/no-node-access -- the pointer-only grip is hidden from assistive technology
  const handle = row.querySelector("[data-drag-handle]");
  if (!handle) throw new Error("Missing drag handle");
  return handle;
}

async function changePlace(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  id: number,
  list: List,
  position: number,
) {
  const field = within(dialog).getByRole("textbox", place(id, list));
  await user.clear(field);
  await user.type(field, `${position}{Enter}`);
}

it("opens the entire Next Up list with named controls and one ordered read", async () => {
  const api = answerLibrary(nextUp, 8);
  const { dialog, user } = await openArrange(nextUp);
  expectOrder(dialog, nextUp, [1, 2, 3, 4, 5, 6, 7, 8]);
  within(dialog)
    .getAllByRole("listitem")
    .forEach((row, index) => {
      expect(
        within(row).getByRole("button", { name: nextUp.remove(index + 1) }),
      ).toBeVisible();
      expect(grip(row)).toHaveAttribute("aria-hidden", "true");
    });
  await user.click(within(dialog).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(dialog).not.toBeVisible());
  expect(api.orderedReads()).toBe(1);
});

it("withholds Arrange after Next Up has loaded one film", async () => {
  answerLibrary(nextUp, 1);
  supplyListGeometry({ x: 800 });
  renderLibrary(<Watchlist />);
  const row = await screen.findByRole("region", { name: "Next Up" });
  expect(within(row).getByRole("button", nextUpBadge(1, 1))).toHaveTextContent(
    "1",
  );
  expect(within(row).queryByRole("button", arrange)).not.toBeInTheDocument();
});

it("returns focus to Arrange after Done", async () => {
  answerLibrary(nextUp, 2);
  const { dialog, opener, user } = await openArrange(nextUp);
  await user.click(within(dialog).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(dialog).not.toBeVisible());
  await waitFor(() => expect(opener).toHaveFocus());
});

it.each(lists)(
  "restores an edited $name number on Escape and closes Arrange on a clean Escape",
  async (list) => {
    const api = answerLibrary(list, 3);
    const { dialog, opener, user } = await openArrange(list);
    const first = within(dialog).getByRole("textbox", place(1, list));
    await user.clear(first);
    await user.type(first, "2");
    await user.keyboard("{Escape}");

    expect(dialog).toBeVisible();
    expect(first).toHaveValue("1");
    expect(first).toHaveFocus();
    // a later save for the same film must complete before checking the writes
    await changePlace(user, dialog, 1, list, 3);
    await waitFor(() => expect(api.orderedReads()).toBe(2));
    await waitFor(() => expectOrder(dialog, list, [2, 3, 1]));
    expect(api.moveWrites).toEqual([
      { id: 1, body: { list: list.kind, position: 3 } },
    ]);

    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener).toHaveFocus());
    await waitFor(() => expect(dialog).not.toBeVisible());
  },
);

it.each([
  { action: "Enter", key: "{Enter}", reveal: true },
  { action: "blur without another control", key: null, reveal: true },
  { action: "blur to Done", key: "{Shift>}{Tab}{/Shift}", reveal: false },
])(
  "moves a film to the end with $action and preserves the expected Arrange view",
  async ({ key, reveal }) => {
    const api = answerLibrary(nextUp, 8);
    const { dialog, user } = await openArrange(nextUp, 120);
    const list = within(dialog).getByRole("list");
    const [firstRow] = within(list).getAllByRole("listitem");
    if (!firstRow) throw new Error("Missing first film");
    const first = within(firstRow).getByRole("textbox", place(1, nextUp));
    first.getBoundingClientRect = () => {
      const row = firstRow.getBoundingClientRect();
      return new DOMRect(row.left, row.top + 20, 44, 32);
    };
    const done = within(dialog).getByRole("button", { name: "Done" });

    await user.clear(first);
    await user.type(first, "8");
    if (key) await user.keyboard(key);
    else act(() => first.blur());

    await waitFor(() => expect(api.orderedReads()).toBe(2));
    await waitFor(() => expectOrder(dialog, nextUp, [2, 3, 4, 5, 6, 7, 8, 1]));
    expect(api.moveWrites).toEqual([
      { id: 1, body: { list: "next_up", position: 8 } },
    ]);
    if (reveal) {
      if (key) expect(first).toHaveFocus();
      else expect(first).not.toHaveFocus();
      await waitFor(() => {
        const field = first.getBoundingClientRect();
        const view = list.getBoundingClientRect();
        expect(field.top).toBeGreaterThanOrEqual(view.top);
        expect(field.bottom).toBeLessThanOrEqual(view.bottom);
      });
    } else {
      await afterRevealFrames();
      expect(done).toHaveFocus();
      expect(list.scrollTop).toBe(0);
    }
  },
);

it.each([
  { action: "blur without another control", toAnotherControl: false },
  { action: "blur to another badge", toAnotherControl: true },
])(
  "moves a row card on $action and preserves the expected view",
  async ({ toAnotherControl }) => {
    const api = answerLibrary(nextUp, 8);
    const width = 800;
    const stride = 272;
    const geometry = supplyListGeometry({ x: width });
    mockViewport(1024, 800);
    renderLibrary(<Watchlist />);
    const user = userEvent.setup();
    const region = await screen.findByRole("region", { name: "Next Up" });
    const list = within(region).getByRole("list");
    vi.spyOn(list, "clientWidth", "get").mockReturnValue(width);
    vi.spyOn(list, "scrollTo").mockImplementation(function (
      this: HTMLElement,
      options: ScrollToOptions | number = {},
    ) {
      if (typeof options === "object")
        geometry.scrollTo(this, Math.min(options.left ?? 0, 5 * stride));
    });
    const items = within(list).getAllByRole("listitem");
    for (const item of items) {
      item.getBoundingClientRect = () =>
        new DOMRect(
          10 +
            // eslint-disable-next-line testing-library/no-node-access -- stub the card's position in the scroll layout
            Array.from(list.children).indexOf(item) * stride -
            list.scrollLeft,
          10,
          stride - 16,
          80,
        );
    }
    const [firstRow, secondRow] = items;
    if (!firstRow || !secondRow) throw new Error("Missing films");
    await user.click(within(firstRow).getByRole("button", nextUpBadge(1, 1)));
    const first = within(firstRow).getByRole("textbox", place(1, nextUp));
    const second = within(secondRow).getByRole("button", nextUpBadge(2, 2));
    await user.clear(first);
    await user.type(first, "8");
    if (toAnotherControl) act(() => second.focus());
    else act(() => first.blur());

    await waitFor(() => expect(api.orderedReads()).toBe(2));
    expect(api.moveWrites).toEqual([
      { id: 1, body: { list: "next_up", position: 8 } },
    ]);
    expect(within(list).getAllByRole("listitem").at(-1)).toBe(firstRow);
    if (toAnotherControl) {
      await afterRevealFrames();
      expect(second).toHaveFocus();
      expect(list.scrollLeft).toBe(0);
    } else {
      await waitFor(() => {
        const card = firstRow.getBoundingClientRect();
        expect(card.right).toBeLessThanOrEqual(
          list.getBoundingClientRect().right,
        );
        expect(card.left).toBeGreaterThanOrEqual(
          list.getBoundingClientRect().left,
        );
      });
      expect(
        within(firstRow).getByRole("button", nextUpBadge(1, 8)),
      ).toHaveFocus();
    }
  },
);

it("shows a move by Enter before scrolling Arrange to its number", async () => {
  const api = answerLibrary(nextUp, 8);
  const { dialog, user } = await openArrange(nextUp, 120);
  const list = within(dialog).getByRole("list");
  const [firstRow] = within(list).getAllByRole("listitem");
  if (!firstRow) throw new Error("Missing first film");
  const first = within(firstRow).getByRole("textbox", place(1, nextUp));
  first.getBoundingClientRect = () => {
    const row = firstRow.getBoundingClientRect();
    return new DOMRect(row.left, row.top + 20, 44, 32);
  };
  // sample the frame of the move after callbacks already queued by the commit
  const scrollAtMove: number[] = [];
  const observer = new MutationObserver(() => {
    observer.disconnect();
    requestAnimationFrame(() => scrollAtMove.push(list.scrollTop));
  });
  observer.observe(list, { childList: true });
  onTestFinished(() => observer.disconnect());

  await user.clear(first);
  await user.type(first, "8");
  await user.keyboard("{Enter}");

  await waitFor(() => expectOrder(dialog, nextUp, [2, 3, 4, 5, 6, 7, 8, 1]));
  await waitFor(() => expect(scrollAtMove).toHaveLength(1));
  expect(scrollAtMove).toEqual([0]);
  await waitFor(() => {
    const field = first.getBoundingClientRect();
    const view = list.getBoundingClientRect();
    expect(field.bottom).toBeLessThanOrEqual(view.bottom);
    expect(field.top).toBeGreaterThanOrEqual(view.top);
  });
  expect(first).toHaveFocus();
  await waitFor(() => expect(api.orderedReads()).toBe(2));
  expect(api.moveWrites).toEqual([
    { id: 1, body: { list: "next_up", position: 8 } },
  ]);
});

it("brings the whole number into view on Enter while Arrange is scaled", async () => {
  const api = answerLibrary(nextUp, 8);
  const height = 120;
  const scale = 0.8;
  const { dialog, user } = await openArrange(nextUp, height);
  const list = within(dialog).getByRole("list");
  const [firstRow] = within(list).getAllByRole("listitem");
  if (!firstRow) throw new Error("Missing first film");
  const first = within(firstRow).getByRole("textbox", place(1, nextUp));
  vi.spyOn(list, "offsetHeight", "get").mockReturnValue(height);
  list.getBoundingClientRect = () => new DOMRect(10, 10, 80, height * scale);
  const rowRect = firstRow.getBoundingClientRect.bind(firstRow);
  const fieldLayoutTop = () => rowRect().top - 10 + 20;
  first.getBoundingClientRect = () =>
    new DOMRect(10, 10 + fieldLayoutTop() * scale, 44, 32 * scale);

  await user.clear(first);
  await user.type(first, "8{Enter}");

  await waitFor(() => expectOrder(dialog, nextUp, [2, 3, 4, 5, 6, 7, 8, 1]));
  await waitFor(() => {
    expect(fieldLayoutTop()).toBeGreaterThanOrEqual(0);
    expect(fieldLayoutTop() + 32).toBeLessThanOrEqual(height);
  });
  expect(first).toHaveFocus();
  await waitFor(() =>
    expect(api.moveWrites).toEqual([
      { id: 1, body: { list: "next_up", position: 8 } },
    ]),
  );
});

it("brings the whole number into view on a long Enter move when the list's height isn't whole", async () => {
  const api = answerLibrary(nextUp, 20);
  const height = 120.4;
  const { dialog, user } = await openArrange(nextUp, 120);
  const list = within(dialog).getByRole("list");
  const [firstRow] = within(list).getAllByRole("listitem");
  if (!firstRow) throw new Error("Missing first film");
  const first = within(firstRow).getByRole("textbox", place(1, nextUp));
  // the browser rounds the layout height; the drawn list keeps its fraction
  vi.spyOn(list, "offsetHeight", "get").mockReturnValue(Math.round(height));
  list.getBoundingClientRect = () => new DOMRect(10, 10, 80, height);
  const rowRect = firstRow.getBoundingClientRect.bind(firstRow);
  const fieldLayoutTop = () => rowRect().top - 10 + 20;
  first.getBoundingClientRect = () =>
    new DOMRect(10, 10 + fieldLayoutTop(), 44, 32);

  await user.clear(first);
  await user.type(first, "20{Enter}");

  await waitFor(() => expect(list.scrollTop).toBeGreaterThan(0));
  await waitFor(() => {
    expect(fieldLayoutTop()).toBeGreaterThanOrEqual(0);
    expect(fieldLayoutTop() + 32).toBeLessThanOrEqual(height);
  });
  expect(first).toHaveFocus();
  await waitFor(() =>
    expect(api.moveWrites).toEqual([
      { id: 1, body: { list: "next_up", position: 20 } },
    ]),
  );
});

it("leaves Arrange's list where it is when focus moves on before Enter's scroll", async () => {
  const api = answerLibrary(nextUp, 8);
  const { dialog, user } = await openArrange(nextUp, 120);
  const list = within(dialog).getByRole("list");
  const [firstRow, secondRow] = within(list).getAllByRole("listitem");
  if (!firstRow || !secondRow) throw new Error("Missing films");
  const first = within(firstRow).getByRole("textbox", place(1, nextUp));
  const second = within(secondRow).getByRole("textbox", place(2, nextUp));
  first.getBoundingClientRect = () => {
    const row = firstRow.getBoundingClientRect();
    return new DOMRect(row.left, row.top + 20, 44, 32);
  };
  // in the frame that first shows the move, focus moves to the film now first
  const observer = new MutationObserver(() => {
    observer.disconnect();
    requestAnimationFrame(() => second.focus());
  });
  observer.observe(list, { childList: true });
  onTestFinished(() => observer.disconnect());

  await user.clear(first);
  await user.type(first, "8{Enter}");

  await waitFor(() => expectOrder(dialog, nextUp, [2, 3, 4, 5, 6, 7, 8, 1]));
  await waitFor(() => expect(second).toHaveFocus());
  await afterRevealFrames();
  expect(list.scrollTop).toBe(0);
  expect(second).toHaveFocus();
  await waitFor(() =>
    expect(api.moveWrites).toEqual([
      { id: 1, body: { list: "next_up", position: 8 } },
    ]),
  );
});

it("keeps Arrange open after one removal and closes it after the last", async () => {
  const api = answerLibrary(nextUp, 2);
  const { dialog, opener, user } = await openArrange(nextUp);
  await user.click(
    within(dialog).getByRole("button", { name: nextUp.remove(1) }),
  );
  await waitFor(() =>
    expect(within(dialog).getByRole("textbox", place(2, nextUp))).toHaveValue(
      "1",
    ),
  );
  expect(dialog).toBeVisible();
  expect(opener).not.toBeInTheDocument();

  await user.click(
    within(dialog).getByRole("button", { name: nextUp.remove(2) }),
  );
  await waitFor(() => expect(dialog).not.toBeVisible());
  const removalToasts = await screen.findAllByRole("status", {
    name: "Moved out of Next Up.",
  });
  // the newest comes first
  expect(
    removalToasts.map((removal) =>
      within(removal).getByRole("button", { name: /^Undo/ }),
    ),
  ).toEqual(
    [2, 1].map((id) =>
      screen.getByRole("button", { name: `Undo, Film ${id}` }),
    ),
  );
  const pool = await screen.findByRole("grid", { name: "Films" });
  expect(
    await within(pool).findByRole("article", { name: "Film 1" }),
  ).toBeVisible();
  expect(
    await within(pool).findByRole("article", { name: "Film 2" }),
  ).toBeVisible();
  expect(api.saves).toEqual(
    [1, 2].map((id) => ({
      id,
      body: {
        user_next_up: false,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    })),
  );
});

it.each(lists)(
  "moves $name through a number and a $pointer grip",
  async (list) => {
    const api = answerLibrary(list, 3);
    const { dialog, user } = await openArrange(list);
    await changePlace(user, dialog, 1, list, 3);
    await waitFor(() => expect(api.orderedReads()).toBe(2));
    expectOrder(dialog, list, [2, 3, 1]);

    const ordered = within(dialog).getByRole("list");
    supplyDragGeometry(ordered, "y");
    const last = within(ordered).getAllByRole("listitem")[2];
    if (!last) throw new Error("Missing third film to drag");
    fireEvent.pointerDown(grip(last), dragPoint("y", 250, list.pointer));
    fireEvent.pointerMove(ordered, dragPoint("y", 50, list.pointer));
    fireEvent.pointerUp(ordered, dragPoint("y", 50, list.pointer));
    await waitFor(() => expect(api.orderedReads()).toBe(3));
    expectOrder(dialog, list, [1, 2, 3]);
    expect(api.moveWrites).toEqual(
      [3, 1].map((position) => ({
        id: 1,
        body: { list: list.kind, position },
      })),
    );
  },
);

it.each(lists)(
  "keeps the $name order visible on a failed later read and refreshes it on Retry",
  async (list) => {
    const api = answerLibrary(list, 2, { failOrderedRead: 2 });
    const { dialog, user } = await openArrange(list);
    await changePlace(user, dialog, 1, list, 2);
    const message = await within(dialog).findByText(
      `Couldn't load ${list.name}.`,
    );
    expect(message).toBeVisible();
    expectOrder(dialog, list, [2, 1]);

    api.addFilmToList(3);
    await user.click(within(dialog).getByRole("button", { name: "Retry" }));
    await within(dialog).findByRole("textbox", place(3, list));
    expectOrder(dialog, list, [2, 1, 3]);
    expect(message).not.toBeInTheDocument();
    expect(api.orderedReads()).toBe(3);
  },
);

it("removes a film from Favorites with its own flag", async () => {
  const api = answerLibrary(favorites, 2);
  const { dialog, user } = await openArrange(favorites);
  await user.click(
    within(dialog).getByRole("button", { name: favorites.remove(1) }),
  );
  await waitFor(() =>
    expect(
      within(dialog).getByRole("textbox", place(2, favorites)),
    ).toHaveValue("1"),
  );
  expectOrder(dialog, favorites, [2]);
  expect(api.saves).toEqual([
    {
      id: 1,
      body: {
        user_favorite: false,
        press: true,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    },
  ]);
});

it("can remove a film again after Retry shows it rejoined Next Up", async () => {
  const api = answerLibrary(nextUp, 3, { failOrderedRead: 2 });
  const { dialog, user } = await openArrange(nextUp);
  const remove = { name: nextUp.remove(1) };
  await user.click(within(dialog).getByRole("button", remove));
  await within(dialog).findByText("Couldn't load Next Up.");

  api.addFilmToList(1);
  await user.click(within(dialog).getByRole("button", { name: "Retry" }));
  await waitFor(() => expectOrder(dialog, nextUp, [2, 3, 1]));
  expect(within(dialog).getByRole("button", remove)).toBeEnabled();
  await user.click(within(dialog).getByRole("button", remove));
  await waitFor(() => expectOrder(dialog, nextUp, [2, 3]));
});

it("keeps a removal behind that film's move and defers the ordered read during the move", async () => {
  const response = gate();
  const api = answerLibrary(nextUp, 3, { beforeMove: response.wait });
  try {
    const { dialog, user } = await openArrange(nextUp);
    await changePlace(user, dialog, 1, nextUp, 3);
    await waitFor(() => expect(api.moveWrites).toHaveLength(1));
    await user.click(
      within(dialog).getByRole("button", { name: nextUp.remove(1) }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: nextUp.remove(2) }),
    );

    // this save can finish while Film 1's move is held and invalidates both reads
    const pool = screen.getByRole("grid", { name: "Films", hidden: true });
    await within(pool).findByRole("article", { name: "Film 2", hidden: true });
    expect(api.saves.map(({ id }) => id)).toEqual([2]);
    expect(api.orderedReads()).toBe(1);

    response.release();
    await waitFor(() =>
      expect(within(dialog).getByRole("textbox", place(3, nextUp))).toHaveValue(
        "1",
      ),
    );
    await waitFor(() => expectOrder(dialog, nextUp, [3]));
    expect(api.saves.map(({ id }) => id)).toEqual([2, 1]);
  } finally {
    response.release();
  }
});

it("draws partly visible Arrange rows whole before intersections arrive and swaps controls on scroll", async () => {
  const startedWhole = watchForControlMount(nextUp.remove(3));
  answerLibrary(nextUp, 4);
  const { dialog, geometry } = await openArrange(nextUp, 120);
  const ordered = within(dialog).getByRole("list");
  const [, second, third] = within(ordered).getAllByRole("listitem");
  if (!second || !third) throw new Error("Missing second or third row");
  const removeSecond = { name: nextUp.remove(2) };
  const removeThird = { name: nextUp.remove(3) };
  expect(within(second).getByRole("button", removeSecond)).toBeVisible();
  expect(within(third).getByText("Film 3")).toBeVisible();
  expect(within(third).getByRole("presentation")).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w92/poster-3.jpg",
  );
  expect(within(third).getByRole("textbox", place(3, nextUp))).toHaveValue("3");
  expect(
    within(third).queryByRole("button", removeThird),
  ).not.toBeInTheDocument();

  expect(startedWhole()).toBe(false);

  geometry.scrollTo(ordered, 200);

  expect(within(third).getByRole("button", removeThird)).toBeVisible();
  expect(grip(third)).toHaveAttribute("aria-hidden", "true");
  expect(
    within(second).queryByRole("button", removeSecond),
  ).not.toBeInTheDocument();
});

it("tabs from the last visible Arrange row to the next number and keeps its controls while focused", async () => {
  answerLibrary(nextUp, 3);
  const { dialog, user } = await openArrange(nextUp, 120);
  const removeSecond = within(dialog).getByRole("button", {
    name: nextUp.remove(2),
  });
  const removeThird = { name: nextUp.remove(3) };
  const thirdField = within(dialog).getByRole("textbox", place(3, nextUp));
  await user.tab();
  await user.tab();
  await user.tab();
  await user.tab();
  expect(removeSecond).toHaveFocus();
  expect(
    within(dialog).queryByRole("button", removeThird),
  ).not.toBeInTheDocument();

  await user.tab();

  expect(thirdField).toHaveFocus();
  await user.tab();
  expect(within(dialog).getByRole("button", removeThird)).toHaveFocus();
  await user.tab();
  await waitFor(() =>
    expect(
      within(dialog).queryByRole("button", removeThird),
    ).not.toBeInTheDocument(),
  );
});

it("moves focus to the next Arrange remove button, or the previous one at the end", async () => {
  const heldRead = { started: false, response: gate() };
  answerLibrary(nextUp, 4, { beforeRemovalRead: heldRead });
  const { dialog, user } = await openArrange(nextUp, 120);
  const remove = (id: number) =>
    within(dialog).getByRole("button", { name: nextUp.remove(id) });
  try {
    await user.click(remove(2));
    await waitFor(() => {
      expect(screen.getByText("Moved out of Next Up.")).toBeVisible();
      expect(heldRead.started).toBe(true);
    });
    expect(remove(2)).toHaveFocus();
    heldRead.response.release();
    await waitFor(() => expect(remove(3)).toHaveFocus());
  } finally {
    heldRead.response.release();
  }

  const last = within(dialog).getByRole("textbox", place(4, nextUp));
  await user.tab();
  expect(last).toHaveFocus();
  await user.tab();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(remove(3)).toHaveFocus());
});

it("leaves the Arrange poster's box alone when its image fails", async () => {
  answerLibrary(nextUp, 4);
  const { dialog } = await openArrange(nextUp, 120, styleSystem);
  const [row] = within(dialog).getAllByRole("listitem");
  if (!row) throw new Error("Expected a film row");
  const image = within(row).getByAltText("");
  const box = expectWaitingPicture(image);
  expect(image).toHaveAttribute("draggable", "false");
  expect(image).toHaveAttribute("loading", "lazy");
  fireEvent.error(image);
  expect(within(row).queryByAltText("")).not.toBeInTheDocument();
  expect(box).toBeEmptyDOMElement();
  expect(box).toBeVisible();
  expectPictureSize(box, "7", "10");
  expect(within(row).getByText("Film 1")).toBeVisible();
});

it("keeps the list picker's poster box and shows a decorative placeholder on failure", () => {
  const film = createMockMovieListItem({
    poster_path: "/list-picker-poster.jpg",
  });
  render(<OrderedListPickerRow film={film} status="On your watchlist" />, {
    system: styleSystem,
  });
  const poster = screen.getByAltText("");
  const box = expectWaitingPicture(poster);
  expect(poster).toHaveAttribute("draggable", "false");
  expect(poster).toHaveAttribute("loading", "lazy");
  fireEvent.error(poster);
  expect(screen.queryByAltText("")).not.toBeInTheDocument();
  const placeholder = within(box).getByRole("img", { hidden: true });
  expect(placeholder).toHaveAttribute("aria-hidden", "true");
  expect(placeholder).toBeVisible();
});
