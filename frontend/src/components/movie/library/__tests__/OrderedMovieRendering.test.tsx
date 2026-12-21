import { ChakraProvider } from "@chakra-ui/react";
import {
  MutationCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { apiBaseUrl } from "@/config/baseUrls";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { orderedMovieListQuery } from "@/lib/queries";
import { defaultSystem } from "@/theme";
import { isRecord } from "@/utilities/typeGuards";
import { dragPoint, supplyDragGeometry } from "@tests/helpers/drag-geometry";
import { authHandlers } from "@tests/helpers/auth";
import { filmPage } from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { ArrangeMovieListDialog } from "../ArrangeMovieListDialog";
import { OrderedMovieRow } from "../OrderedMovieRow";

const counts = vi.hoisted(() => ({
  items: 0,
  posters: 0,
  numbers: 0,
  styledNumbers: 0,
}));

// count at JSX boundaries while rendering the real components and DOM
vi.mock("react/jsx-dev-runtime", async (importOriginal) => {
  const runtime =
    await importOriginal<typeof import("react/jsx-dev-runtime")>();
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const element = runtime.jsxDEV(...args);
    const { props } = element;
    if (!isRecord(props)) return element;
    if ((element.type === "li" || props.as === "li") && props.onPointerDown)
      counts.items++;
    if (
      props.loading === "lazy" &&
      props.src === "https://image.tmdb.org/t/p/w342/film-1.jpg"
    )
      counts.posters++;
    if (props.inputMode === "numeric") {
      if (props["aria-label"] === "Place of Film 1 in Next Up")
        counts.numbers++;
      if (props.variant === "outline") counts.styledNumbers++;
    }
    return element;
  };
  return { ...runtime, jsxDEV };
});

const ids = [1, 2, 3, 4, 5, 6, 7, 8];
type View = "row" | "Arrange";
const views: View[] = ["row", "Arrange"];

function List({ view }: { view: View }) {
  const read = useOrderedMovieList("next_up");
  if (view === "row") {
    return (
      <OrderedMovieRow
        list="next_up"
        title="Next Up"
        films={read.data?.results ?? []}
        source="watchlist"
      />
    );
  }
  return (
    <ArrangeMovieListDialog
      list="next_up"
      read={read}
      open
      onOpenChange={() => {}}
      finalFocusEl={() => null}
    />
  );
}

beforeEach(() => {
  mockViewport(1024, 800);
  supplyListGeometry({ x: 210, y: 210 });
});

function draw(view: View) {
  const mutationCache = new MutationCache();
  const client = new QueryClient({
    mutationCache,
    defaultOptions: {
      queries: { staleTime: Infinity, gcTime: Infinity, retry: false },
    },
  });
  const { results, ...pagination } = filmPage(ids);
  if (!results) throw new Error("Missing fixture films");
  results.forEach((film) => {
    film.poster_path = `/film-${film.tmdb_id}.jpg`;
  });
  const page = { ...pagination, results };
  const query = orderedMovieListQuery("next_up");
  client.setQueryData(query.queryKey, page);
  const observers = new Map<number, Set<unknown>>();
  onTestFinished(
    mutationCache.subscribe((event) => {
      if (event.type !== "observerOptionsUpdated") return;
      const [key, id] = event.observer.options.mutationKey ?? [];
      if (key !== "movie-save" || typeof id !== "number") return;
      const forFilm = observers.get(id) ?? new Set();
      forFilm.add(event.observer);
      observers.set(id, forFilm);
    }),
  );
  Object.assign(counts, { items: 0, posters: 0, numbers: 0, styledNumbers: 0 });
  const { unmount } = render(
    <QueryClientProvider client={client}>
      <ChakraProvider value={defaultSystem}>
        <MemoryRouter>
          <List view={view} />
        </MemoryRouter>
      </ChakraProvider>
    </QueryClientProvider>,
  );
  const list = screen.getByRole("list");
  return { list, observers, page, unmount };
}

const place = (id: number) => ({ name: `Place of Film ${id} in Next Up` });
const badge = (id: number, position: number) => ({
  name: `${place(id).name}: ${position}`,
});

it.each(views)(
  "%s previews pointer moves without drawing film shells",
  async (view) => {
    const { list } = draw(view);
    const axis = view === "row" ? "x" : "y";
    supplyDragGeometry(list, axis, { viewport: 210 });
    const first = within(list).getAllByRole("listitem")[0];
    if (!first) throw new Error("Missing first film");
    const press =
      view === "row"
        ? within(first).getByRole("link", { name: "Film 1" })
        : // eslint-disable-next-line testing-library/no-node-access -- the grip is pointer-only
          first.querySelector("[data-drag-handle]");
    if (!press) throw new Error("Missing drag target");
    fireEvent.pointerDown(press, dragPoint(axis, 65));
    fireEvent.pointerMove(list, dragPoint(axis, 125));
    expect(first).toHaveStyle({
      transform: `translate${axis.toUpperCase()}(60px)`,
    });
    counts.items = 0;
    fireEvent.pointerMove(list, dragPoint(axis, 135));
    fireEvent.pointerMove(list, dragPoint(axis, 145));
    expect(first).toHaveStyle({
      transform: `translate${axis.toUpperCase()}(80px)`,
    });
    expect(counts.items).toBe(0);
    fireEvent.keyDown(list, { key: "Escape" });
  },
);

it.each(views)(
  "%s draws only films whose place changed on a short numbered move",
  async (view) => {
    const { list, page } = draw(view);
    authHandlers();
    const pending = gate();
    onTestFinished(pending.release);
    const [first, second, ...others] = page.results;
    if (!first || !second) throw new Error("Missing films to move");
    server.use(
      http.put(`${apiBaseUrl}/user-movie-data/1/place`, async () => {
        await pending.wait;
        return HttpResponse.json(first.user_movie_data);
      }),
      http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
        HttpResponse.json({ ...page, results: [second, first, ...others] }),
      ),
    );
    const user = userEvent.setup();
    if (view === "row")
      await user.click(within(list).getByRole("button", badge(1, 1)));
    const input = within(list).getByRole("textbox", place(1));
    await user.clear(input);
    await user.type(input, "2");
    counts.items = 0;
    await user.keyboard("{Enter}");
    if (view === "row") {
      expect(
        await within(list).findByRole("button", badge(2, 1)),
      ).toBeVisible();
      expect(within(list).getByRole("button", badge(1, 2))).toHaveFocus();
    } else {
      await waitFor(() =>
        expect(within(list).getByRole("textbox", place(2))).toHaveValue("1"),
      );
      expect(input).toHaveValue("2");
    }
    // the row also draws the edited card when its field closes
    expect(counts.items).toBe(view === "row" ? 3 : 2);
  },
);

it("draws the visible row poster once before intersections arrive", () => {
  const { list } = draw("row");
  expect(within(list).getByRole("button", badge(1, 1))).toHaveTextContent("1");
  expect(counts.posters).toBe(1);
});

it("draws the visible Arrange number once before intersections arrive", () => {
  const { list } = draw("Arrange");
  expect(
    within(list).getByRole("button", { name: "Move Film 1 out of Next Up" }),
  ).toBeVisible();
  expect(counts.numbers).toBe(1);
});

it.each(views)(
  "%s mounts no per-film mutation observers past the viewport",
  (view) => {
    const { list, observers } = draw(view);
    const last = within(list).getAllByRole("listitem")[7];
    if (!last) throw new Error("Missing last film");
    if (view === "row")
      expect(within(last).getByRole("link", { name: "Film 8" })).toBeVisible();
    else expect(within(last).getByRole("textbox", place(8))).toHaveValue("8");
    expect(observers.get(8)?.size ?? 0).toBe(0);
  },
);

function numberStyle(list: HTMLElement) {
  const style = getComputedStyle(within(list).getByRole("textbox", place(1)));
  return [
    style.width,
    style.height,
    style.paddingInline,
    style.borderRadius,
    style.backgroundColor,
    style.color,
    style.borderColor,
    style.fontVariantNumeric,
    style.getPropertyValue("--focus-ring-color"),
  ];
}

it("shares ranked input styling across Arrange without styling each field separately", async () => {
  const row = draw("row");
  await userEvent
    .setup()
    .click(within(row.list).getByRole("button", badge(1, 1)));
  const expected = numberStyle(row.list);
  row.unmount();
  const { list } = draw("Arrange");
  expect(numberStyle(list)).toEqual(expected);
  expect(counts.styledNumbers).toBe(0);
});
