import { isValidElement, useLayoutEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { apiBaseUrl } from "@/config/baseUrls";
import { libraryPagesQuery } from "@/lib/queries";
import { isRecord } from "@/utilities/typeGuards";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { createMockUserMovieData } from "@tests/mocks/movieData";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { server } from "@tests/mocks/server";
import Library from "@/pages/user/Library";
import Watchlist from "@/pages/user/Watchlist";

const counts = vi.hoisted(() => ({ gridDraws: 0, tooltipPortals: 0 }));

// count the real portal mounting with either form of the tooltip positioner
vi.mock("@chakra-ui/react", async (importOriginal) => {
  const chakra = await importOriginal<typeof import("@chakra-ui/react")>();
  const Portal: typeof chakra.Portal = (props) => {
    const { children } = props;
    const isTooltip =
      isValidElement(children) &&
      (children.type === chakra.Tooltip.Positioner ||
        (isRecord(children.props) &&
          children.props["data-scope"] === "tooltip" &&
          children.props["data-part"] === "positioner"));
    useLayoutEffect(() => {
      if (isTooltip) counts.tooltipPortals++;
    }, [isTooltip]);
    return <chakra.Portal {...props} />;
  };
  return { ...chakra, Portal };
});

vi.mock("react/jsx-dev-runtime", async (importOriginal) => {
  const runtime =
    await importOriginal<typeof import("react/jsx-dev-runtime")>();
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const element = runtime.jsxDEV(...args);
    if (isRecord(element.props) && element.props.role === "grid")
      counts.gridDraws++;
    return element;
  };
  return { ...runtime, jsxDEV };
});

const url = `${apiBaseUrl}/user-movie-data`;
const place = (id: number, list = "Next Up") => ({
  name: `Place of Film ${id} in ${list}`,
});

const badge = (id: number, position: number) => ({
  name: `${place(id).name}: ${position}`,
});

function makeFilm(id: number, inList: boolean) {
  const movie = storedFilm(id);
  movie.user_movie_data = createMockUserMovieData({
    ...movie.user_movie_data,
    user_next_up: inList,
    user_favorite: inList,
  });
  return movie;
}

beforeEach(() => {
  prepareLibrary();
  mockViewport(1280, 900);
  const media = vi.mocked(window.matchMedia).getMockImplementation();
  if (!media) throw new Error("Viewport media mock is missing");
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    query === "(hover: hover)"
      ? { ...media(query), matches: true }
      : media(query),
  );
  supplyListGeometry({ x: 700, y: 800 });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(1280);
});

function PoolReadStatus() {
  const { status } = useInfiniteQuery({
    ...libraryPagesQuery({
      watchlist: true,
      next_up: false,
      sort: "added",
      direction: "desc",
    }),
    enabled: false,
  });
  return <output aria-label="Pool read">{status}</output>;
}

it("draws the row and the ready pool without mounting closed tooltip portals", async () => {
  const response = gate();
  onTestFinished(response.release);
  const films = Array.from({ length: 120 }, (_, index) =>
    makeFilm(index + 1, index < 100),
  );
  server.use(
    http.get(`${url}/movies`, async ({ request }) => {
      if (new URL(request.url).searchParams.get("next_up") === "true")
        await response.wait;
      return libraryMoviesResponse(request, films);
    }),
  );
  counts.tooltipPortals = 0;
  renderLibrary(
    <>
      <Watchlist />
      <PoolReadStatus />
    </>,
  );

  await waitFor(() =>
    expect(screen.getByLabelText("Pool read")).toHaveTextContent("success"),
  );
  expect(screen.queryByRole("heading", { name: "Next Up" })).toBeNull();
  expect(screen.queryByRole("grid")).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Sort by" })).toBeNull();
  response.release();

  const row = await screen.findByRole("region", { name: "Next Up" });
  const pool = screen.getByRole("grid", { name: "Films" });
  expect(within(row).getAllByRole("article")).toHaveLength(100);
  expect(
    within(row).getAllByRole("button", { name: /^Place of / }),
  ).toHaveLength(7);
  expect(within(pool).getAllByRole("article")).toHaveLength(20);
  expect(within(pool).queryAllByRole("textbox")).toHaveLength(0);
  expect(
    within(pool).getAllByRole("button", { name: /^Add Film .* to Next Up$/ }),
  ).toHaveLength(20);
  expect(screen.queryAllByRole("tooltip", { hidden: true })).toHaveLength(0);
  expect(counts.tooltipPortals).toBe(0);

  const add = within(pool).getByRole("button", {
    name: "Add Film 101 to Next Up",
  });
  expect(add).not.toHaveAttribute("aria-describedby");
  const user = userEvent.setup();
  // a control's name waits for the pointer to move on it, past where it arrived
  await user.pointer([
    { target: add, coords: { x: 1, y: 1 } },
    { target: add, coords: { x: 2, y: 1 } },
  ]);
  expect(screen.queryByRole("tooltip")).toBeNull();
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Add to Next Up",
  );
  expect(counts.tooltipPortals).toBe(1);
  expect(add).toHaveAccessibleDescription("Add to Next Up");
  await user.unhover(add);
  await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  expect(add).not.toHaveAttribute("aria-describedby");
  const card = within(pool).getByRole("article", { name: "Film 101" });
  within(card).getByRole("link", { name: "Film 101" }).focus();
  await user.keyboard("{Escape}");
  await user.tab();
  expect(add).toHaveFocus();
  expect(screen.getByRole("tooltip")).toHaveTextContent("Add to Next Up");
  expect(add).toHaveAccessibleDescription("Add to Next Up");
});

it("mounts the sort options when the sort control opens by keyboard", async () => {
  server.use(
    http.get(`${url}/movies`, ({ request }) =>
      libraryMoviesResponse(request, [makeFilm(1, false)]),
    ),
  );
  renderLibrary(<Watchlist />);
  const sort = await screen.findByRole("combobox", { name: "Sort by" });
  const closedListbox = screen.getByRole("listbox", { hidden: true });
  expect(sort).toHaveTextContent("Date added: newest");
  expect(sort).toHaveAttribute("aria-controls", closedListbox.id);
  expect(screen.queryAllByRole("option", { hidden: true })).toHaveLength(0);

  const user = userEvent.setup();
  // tab past the add button in the strip before reaching the sort control
  await user.tab();
  await user.tab();
  expect(sort).toHaveFocus();
  await user.keyboard("{Enter}");
  const listbox = await screen.findByRole("listbox", { name: "Sort by" });
  expect(listbox).toBe(closedListbox);
  expect(within(listbox).getAllByRole("option")).toHaveLength(6);
  await waitFor(() => expect(listbox).toHaveFocus());
  await user.keyboard("{Escape}");
  await waitFor(() => expect(sort).toHaveFocus());
  expect(screen.queryByRole("listbox")).toBeNull();
});

it.each([
  { view: "row", list: "Next Up" },
  { view: "Arrange", list: "Next Up" },
  { view: "Arrange", list: "Favorites" },
])(
  "moves a film in $list $view without drawing the grid",
  async ({ view, list }) => {
    const write = gate();
    onTestFinished(write.release);
    const films = [makeFilm(1, true), makeFilm(2, true), makeFilm(3, false)];
    let orderedFilms = films;
    server.use(
      http.get(`${url}/movies`, ({ request }) =>
        libraryMoviesResponse(
          request,
          new URL(request.url).searchParams.get("sort") === "place"
            ? orderedFilms
            : films,
        ),
      ),
      http.put(`${url}/1/place`, async () => {
        await write.wait;
        const [first, second, ...others] = orderedFilms;
        if (!first || !second) throw new Error("Missing films to move");
        orderedFilms = [second, first, ...others];
        return HttpResponse.json(first.user_movie_data);
      }),
    );
    if (list === "Next Up") renderLibrary(<Watchlist />);
    else renderLibrary(<Library />, "/library");

    const grid = await screen.findByRole("grid", { name: "Films" });
    await within(grid).findByRole("article", { name: "Film 3" });
    const row = screen.getByRole("region", { name: list });
    const user = userEvent.setup();
    let ordered = row;
    if (view === "Arrange") {
      await user.click(within(row).getByRole("button", { name: "Arrange" }));
      ordered = await screen.findByRole("dialog", { name: `Arrange ${list}` });
    } else {
      await user.click(within(row).getByRole("button", badge(1, 1)));
    }
    const input = within(ordered).getByRole("textbox", place(1, list));
    await user.clear(input);
    await user.type(input, "2");

    counts.gridDraws = 0;
    await user.keyboard("{Enter}");
    if (view === "row") {
      expect(await within(row).findByRole("button", badge(2, 1))).toBeVisible();
      expect(within(row).getByRole("button", badge(1, 2))).toHaveFocus();
    } else {
      await waitFor(() =>
        expect(
          within(ordered).getByRole("textbox", place(2, list)),
        ).toHaveValue("1"),
      );
      expect(input).toHaveValue("2");
    }
    expect(counts.gridDraws).toBe(0);
    write.release();
  },
);
