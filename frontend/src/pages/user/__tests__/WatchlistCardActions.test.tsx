import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import Watchlist from "@/pages/user/Watchlist";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const url = `${apiBaseUrl}/user-movie-data`;
const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

beforeEach(prepareLibrary);
afterEach(() => act(() => toaster.remove()));

function startWatchlist(hover = true) {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(hover: hover)" && hover,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  supplyListGeometry({ x: 800 });
  const films = [1, 2, 3].map((id) => {
    const movie = storedFilm(id);
    return {
      ...movie,
      user_movie_data: createMockUserMovieData({
        ...movie.user_movie_data,
        user_next_up: id < 3,
      }),
    };
  });
  const writes: { id: number; body: unknown }[] = [];
  server.use(
    http.get(`${url}/movies`, ({ request }) =>
      libraryMoviesResponse(request, films),
    ),
    http.patch(`${url}/:id`, async ({ params, request }) => {
      const id = Number(params.id);
      const body = await request.json();
      writes.push({ id, body });
      const index = films.findIndex((film) => film.tmdb_id === id);
      const film = films[index];
      if (
        !film ||
        !body ||
        typeof body !== "object" ||
        !("user_next_up" in body) ||
        typeof body.user_next_up !== "boolean"
      )
        return HttpResponse.json({ detail: "Invalid save" }, { status: 422 });
      const before = film.user_movie_data;
      const record = { ...before, user_next_up: body.user_next_up };
      const updated = { ...film, user_movie_data: record };
      films.splice(index, 1);
      const place = "next_up_position" in body ? body.next_up_position : null;
      films.splice(
        typeof place === "number" ? place - 1 : films.length,
        0,
        updated,
      );
      return HttpResponse.json(mockMovieSave(record, before));
    }),
  );
  renderLibrary(
    <>
      <Watchlist />
      <button>After Watchlist</button>
      <Toaster />
    </>,
  );
  return { user: userEvent.setup(), writes };
}

async function poolCard(id: number) {
  const pool = await screen.findByRole("grid", { name: "Films" });
  return within(pool).findByRole("article", { name: `Film ${id}` });
}

const placeName = "Place of Film 3 in Next Up";
const addName = "Add Film 3 to Next Up";

async function expectJoin(position: number) {
  await waitFor(() =>
    expect(screen.getByText("Added to Next Up")).toBeVisible(),
  );
  const row = screen.getByRole("region", { name: "Next Up" });
  await waitFor(() =>
    expect(within(row).getByRole("textbox", { name: placeName })).toHaveValue(
      String(position),
    ),
  );
  await waitFor(() =>
    expect(screen.getAllByRole("article", { name: "Film 3" })).toHaveLength(1),
  );
}

it.each([
  { trigger: "Enter", value: "2", sent: 2, position: 2 },
  { trigger: "blur", value: "1", sent: 1, position: 1 },
  { trigger: "blur past the end", value: "19", sent: 19, position: 3 },
])(
  "ranks a pool film by number on $trigger",
  async ({ trigger, value, sent, position }) => {
    const { user, writes } = startWatchlist();
    const card = await poolCard(3);
    const field = await within(card).findByRole("textbox", { name: placeName });
    expect(field).toHaveValue("");
    await user.hover(card);
    await user.type(field, value);
    if (trigger === "Enter") await user.keyboard("{Enter}");
    else
      await user.click(screen.getByRole("button", { name: "After Watchlist" }));
    await expectJoin(position);
    expect(writes).toEqual([
      {
        id: 3,
        body: { user_next_up: true, next_up_position: sent, time_zone },
      },
    ]);
  },
);

it.each(["pointer", "menu"])(
  "adds a pool film last from its %s action",
  async (device) => {
    const { user, writes } = startWatchlist(device === "pointer");
    const card = await poolCard(3);
    if (device === "pointer") {
      await user.hover(card);
      await user.click(
        await within(card).findByRole("button", { name: addName }),
      );
    } else {
      await user.click(
        within(card).getByRole("button", { name: "Actions for Film 3" }),
      );
      const action = await screen.findByRole("menuitem", {
        name: "Add to Next Up",
      });
      expect(
        within(card).queryByRole("textbox", { name: placeName }),
      ).not.toBeInTheDocument();
      await user.click(action);
    }
    await expectJoin(3);
    expect(writes).toEqual([
      { id: 3, body: { user_next_up: true, time_zone } },
    ]);
  },
);

it("restores empty, invalid and escaped numbers without saving them", async () => {
  const { user, writes } = startWatchlist();
  const card = await poolCard(3);
  const field = await within(card).findByRole("textbox", { name: placeName });
  await user.click(field);
  for (const entry of ["", "0", "-1", "1.5", "abc"]) {
    if (entry) await user.type(field, entry);
    await user.keyboard("{Enter}");
    expect(field).toHaveValue("");
  }
  await user.type(field, "0");
  await user.tab();
  expect(field).toHaveValue("");
  await user.type(field, "1{Escape}");
  expect(field).toHaveValue("");
  await user.tab();
  await user.click(within(card).getByRole("button", { name: addName }));
  await expectJoin(3);
  expect(writes).toEqual([{ id: 3, body: { user_next_up: true, time_zone } }]);
});

it.each(["pointer", "menu"])(
  "moves a row film back to the pool from its %s action",
  async (device) => {
    const { user, writes } = startWatchlist(device === "pointer");
    const row = await screen.findByRole("region", { name: "Next Up" });
    const card = await within(row).findByRole("article", { name: "Film 1" });
    if (device === "pointer") {
      await user.hover(card);
      await user.click(
        await within(card).findByRole("button", {
          name: "Move Film 1 out of Next Up",
        }),
      );
    } else {
      await user.click(
        within(card).getByRole("button", { name: "Actions for Film 1" }),
      );
      await user.click(
        await screen.findByRole("menuitem", { name: "Move out of Next Up" }),
      );
    }
    await waitFor(() =>
      expect(screen.getByText("Moved out of Next Up")).toBeVisible(),
    );
    expect(await poolCard(1)).toBeVisible();
    await waitFor(() =>
      expect(
        within(row).queryByRole("article", { name: "Film 1" }),
      ).not.toBeInTheDocument(),
    );
    expect(writes).toEqual([
      { id: 1, body: { user_next_up: false, time_zone } },
    ]);
  },
);
