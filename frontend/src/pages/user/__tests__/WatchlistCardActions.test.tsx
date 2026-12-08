import { useIsMutating } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import Watchlist from "@/pages/user/Watchlist";
import {
  prepareLibrary,
  renderLibrary,
  storedFilm,
} from "@tests/helpers/library";
import { supplyListGeometry } from "@tests/helpers/list-geometry";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { libraryMoviesResponse } from "@tests/mocks/handlers/user-movies";
import { createMockUserMovieData, mockMovieSave } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const url = `${apiBaseUrl}/user-movie-data`;
const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

beforeEach(prepareLibrary);
afterEach(() => act(() => toaster.remove()));

function holdRead(nextUp: boolean) {
  const response = gate();
  onTestFinished(response.release);
  return { nextUp, started: false, response };
}

function PendingWrites() {
  const pending = useIsMutating();
  return <output aria-label="Pending film saves">{pending}</output>;
}

function startWatchlist(
  hover = true,
  {
    held = [],
    pool = [3],
    ranked = [1, 2],
    newPoolFilms = [],
    beforeJoin,
  }: {
    held?: ReturnType<typeof holdRead>[];
    pool?: number[];
    ranked?: number[];
    newPoolFilms?: number[];
    beforeJoin?: (body: object) => Promise<Response | undefined>;
  } = {},
) {
  const media = vi.mocked(window.matchMedia).getMockImplementation();
  if (!media) throw new Error("Viewport media mock is missing");
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    ...media(query),
    matches: query === "(hover: hover)" && hover,
  }));
  supplyListGeometry({ x: 800 });
  const filmWithMembership = (id: number) => {
    const movie = storedFilm(id);
    return {
      ...movie,
      user_movie_data: createMockUserMovieData({
        ...movie.user_movie_data,
        user_next_up: ranked.includes(id),
      }),
    };
  };
  const films = [...ranked, ...pool].map(filmWithMembership);
  const writes: { id: number; body: unknown }[] = [];
  server.use(
    http.get(`${url}/movies`, async ({ request }) => {
      const nextUp = new URL(request.url).searchParams.get("next_up");
      const read = held.find((read) => nextUp === String(read.nextUp));
      if (read && writes.length) {
        read.started = true;
        await read.response.wait;
      }
      return libraryMoviesResponse(request, films);
    }),
    http.patch(`${url}/:id`, async ({ params, request }) => {
      const id = Number(params.id);
      const body = await request.json();
      writes.push({ id, body });
      const index = films.findIndex((film) => film.tmdb_id === id);
      const film = films[index];
      if (!film || !body || typeof body !== "object")
        return HttpResponse.json({ detail: "Invalid save" }, { status: 422 });
      const before = film.user_movie_data;
      if ("user_on_watchlist" in body && body.user_on_watchlist === false) {
        const record = {
          ...before,
          user_on_watchlist: false,
          user_next_up: false,
        };
        films.splice(index, 1, { ...film, user_movie_data: record });
        return HttpResponse.json(mockMovieSave(record, before));
      }
      if (!("user_next_up" in body) || typeof body.user_next_up !== "boolean")
        return HttpResponse.json({ detail: "Invalid save" }, { status: 422 });
      const refusal = await beforeJoin?.(body);
      if (refusal) return refusal;
      const record = { ...before, user_next_up: body.user_next_up };
      const updated = { ...film, user_movie_data: record };
      films.splice(index, 1);
      const place = "next_up_position" in body ? body.next_up_position : null;
      films.splice(
        typeof place === "number" ? place - 1 : films.length,
        0,
        updated,
      );
      films.unshift(...newPoolFilms.map(filmWithMembership));
      return HttpResponse.json(mockMovieSave(record, before));
    }),
  );
  renderLibrary(
    <>
      <Watchlist />
      <button>After Watchlist</button>
      <Toaster />
      <PendingWrites />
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

it.each([
  "click",
  "Enter",
  "Space",
  "a numbered save that fails after the click",
  "a numbered save that fails before the click completes",
] as const)(
  "submits one numbered join when Add follows typing with %s",
  async (activation) => {
    const save = gate();
    const fails = activation.startsWith("a numbered save");
    const holdPointer =
      activation === "a numbered save that fails before the click completes";
    onTestFinished(save.release);
    const { user, writes } = startWatchlist(true, {
      beforeJoin: async (body) => {
        if (!("next_up_position" in body)) return;
        await save.wait;
        return fails
          ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
          : undefined;
      },
    });
    const card = await poolCard(3);
    await user.hover(card);
    const field = within(card).getByRole("textbox", { name: placeName });
    const add = within(card).getByRole("button", { name: addName });
    await user.type(field, "1");
    if (activation === "Enter" || activation === "Space") {
      await user.tab();
      expect(add).toHaveFocus();
      await user.keyboard(activation === "Enter" ? "{Enter}" : " ");
    } else if (holdPointer) {
      await user.pointer({ keys: "[MouseLeft>]", target: add });
    } else {
      await user.click(add);
    }
    await waitFor(() => expect(writes).toHaveLength(1));
    save.release();
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Pending film saves" }),
      ).toHaveTextContent("0"),
    );
    if (holdPointer) {
      await user.pointer({ keys: "[/MouseLeft]", target: add });
      await waitFor(() =>
        expect(
          screen.getByRole("status", { name: "Pending film saves" }),
        ).toHaveTextContent("0"),
      );
    }
    if (fails) {
      const row = screen.getByRole("region", { name: "Next Up" });
      await screen.findByRole("status", { name: "Failed to save changes" });
      expect(
        within(row).queryByRole("article", { name: "Film 3" }),
      ).not.toBeInTheDocument();
      expect(await poolCard(3)).toBeVisible();
    } else {
      await expectJoin(1);
    }
    expect(writes).toEqual([
      { id: 3, body: { user_next_up: true, next_up_position: 1, time_zone } },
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
      expect(
        within(card).getByRole("textbox", { name: placeName }),
      ).toHaveValue("");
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

it.each(["Enter", "Space", "click", "no activation"])(
  "adds last on a later visit to Add after a failed numbered save (%s on the first visit)",
  async (activation) => {
    const { user, writes } = startWatchlist(true, {
      beforeJoin: async (body) =>
        "next_up_position" in body
          ? HttpResponse.json({ detail: "Unavailable" }, { status: 503 })
          : undefined,
    });
    const card = await poolCard(3);
    const field = within(card).getByRole("textbox", { name: placeName });
    const add = within(card).getByRole("button", { name: addName });
    await user.type(field, "1");
    await user.tab();
    expect(add).toHaveFocus();
    await screen.findByRole("status", { name: "Failed to save changes" });
    const pending = screen.getByRole("status", { name: "Pending film saves" });
    await waitFor(() => expect(pending).toHaveTextContent("0"));

    if (activation === "click") await user.click(add);
    else if (activation !== "no activation")
      await user.keyboard(activation === "Enter" ? "{Enter}" : " ");
    await waitFor(() => expect(pending).toHaveTextContent("0"));

    const numbered = {
      id: 3,
      body: { user_next_up: true, next_up_position: 1, time_zone },
    };
    expect(writes).toEqual([numbered]);
    const row = screen.getByRole("region", { name: "Next Up" });
    expect(
      within(row).queryByRole("article", { name: "Film 3" }),
    ).not.toBeInTheDocument();
    expect(await poolCard(3)).toBeVisible();

    await user.tab({ shift: true });
    expect(field).toHaveFocus();
    expect(field).toHaveValue("");
    await user.tab();
    expect(add).toHaveFocus();
    await user.keyboard("{Enter}");
    await expectJoin(3);
    expect(writes).toEqual([
      numbered,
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

it.each([
  { removed: 1, neighbor: 2, menu: false },
  { removed: 2, neighbor: 1, menu: false },
  { removed: 1, neighbor: 2, menu: true },
])(
  "hands off row focus after Film $removed leaves (menu: $menu)",
  async ({ removed, neighbor, menu }) => {
    const held = holdRead(true);
    const { user } = startWatchlist(!menu, { held: [held], pool: [3, 4] });
    const row = await screen.findByRole("region", { name: "Next Up" });
    const card = within(row).getByRole("article", { name: `Film ${removed}` });
    const control = (id: number) => ({
      name: menu ? `Actions for Film ${id}` : `Move Film ${id} out of Next Up`,
    });
    const pressed = within(card).getByRole("button", control(removed));
    await tabTo(user, pressed);
    if (menu) {
      await openMenuOnFirstAction(user, "Move out of Next Up");
    }
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByText("Moved out of Next Up")).toBeVisible();
      expect(held.started).toBe(true);
    });
    expect(within(card).getByRole("button", control(removed))).toHaveFocus();
    held.response.release();
    await waitFor(() => {
      expect(card).not.toBeInTheDocument();
      expect(within(row).getByRole("button", control(neighbor))).toHaveFocus();
    });
  },
);

async function tabTo(
  user: ReturnType<typeof userEvent.setup>,
  target: HTMLElement,
) {
  for (let step = 0; document.activeElement !== target && step < 50; step++) {
    await user.tab();
  }
  expect(target).toHaveFocus();
}

async function openMenuOnFirstAction(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.keyboard("{ArrowDown}");
  const option = await screen.findByRole("menuitem", { name });
  const menu = screen.getByRole("menu");
  await waitFor(() => expect(menu).toHaveFocus());
  await waitFor(() =>
    expect(menu).toHaveAttribute("aria-activedescendant", option.id),
  );
}

it.each([
  { added: 3, neighbor: 4, action: "button" },
  { added: 4, neighbor: 3, action: "number" },
  { added: 3, neighbor: 4, action: "menu" },
  { added: 3, neighbor: 4, action: "undrawn" },
] as const)(
  "hands off pool focus after Film $added joins via $action",
  async ({ added, neighbor, action }) => {
    const held = holdRead(false);
    const undrawn = action === "undrawn";
    if (undrawn) {
      mockViewport(390, 300);
      measuredCollectionGeometry();
      vi.stubGlobal("innerHeight", 300);
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(10000);
      vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(
        190,
      );
    }
    const { user } = startWatchlist(action !== "menu", {
      held: [held],
      pool: undrawn ? [3, 4, 5, 6, 7, 8, 9, 10] : [3, 4],
      newPoolFilms: undrawn ? [11, 12, 13, 14, 15, 16, 17, 18] : [],
    });
    const card = await poolCard(added);
    const grid = screen.getByRole("grid", { name: "Films" });
    const control = (id: number) =>
      action === "menu"
        ? { name: `Actions for Film ${id}` }
        : action === "number"
          ? { name: `Place of Film ${id} in Next Up` }
          : { name: `Add Film ${id} to Next Up` };
    const role = action === "number" ? "textbox" : "button";
    const pressed = within(card).getByRole(role, control(added));
    await tabTo(user, pressed);
    if (action === "number") await user.keyboard("1");
    if (action === "menu") {
      await openMenuOnFirstAction(user, "Add to Next Up");
    }
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.getByText("Added to Next Up")).toBeVisible();
      expect(held.started).toBe(true);
    });
    expect(within(card).getByRole(role, control(added))).toHaveFocus();
    held.response.release();
    await waitFor(() => {
      expect(card).not.toBeInTheDocument();
      expect(within(grid).getByRole(role, control(neighbor))).toHaveFocus();
      if (undrawn) expect(window.scrollY).toBeGreaterThan(0);
    });
  },
);

it("leaves focus where it went when a pool number saves on blur", async () => {
  const held = holdRead(false);
  const { user } = startWatchlist(true, { held: [held], pool: [3, 4] });
  const card = await poolCard(3);
  const number = within(card).getByRole("textbox", { name: placeName });
  await tabTo(user, number);
  await user.keyboard("1");
  await user.click(screen.getByRole("button", { name: "After Watchlist" }));
  await waitFor(() => {
    expect(screen.getByText("Added to Next Up")).toBeVisible();
    expect(held.started).toBe(true);
  });
  const after = screen.getByRole("button", { name: "After Watchlist" });
  expect(after).toHaveFocus();
  held.response.release();
  await waitFor(() => expect(card).not.toBeInTheDocument());
  expect(after).toHaveFocus();
});

it.each([
  { action: "entering a number", role: "textbox", name: placeName },
  { action: "the add button", role: "button", name: addName },
  { action: "the menu", role: "button", name: "Actions for Film 3" },
  { action: "leaving the watchlist", role: "button", name: "Watchlist" },
] as const)(
  "focuses the Next Up add button after the last pool film leaves via $action",
  async ({ action, role, name }) => {
    const held = holdRead(false);
    const { user, writes } = startWatchlist(action !== "the menu", {
      held: [held],
    });
    const card = await poolCard(3);
    const pressed = within(card).getByRole(role, { name });
    await tabTo(user, pressed);
    if (role === "textbox") await user.keyboard("1");
    if (action === "the menu") {
      await openMenuOnFirstAction(user, "Add to Next Up");
    }
    await user.keyboard("{Enter}");
    await waitFor(() => expect(held.started).toBe(true));
    await waitFor(() => expect(pressed).toHaveFocus());
    held.response.release();

    expect(
      await screen.findByText("Films you add to your watchlist land here."),
    ).toBeVisible();
    const row = screen.getByRole("region", { name: "Next Up" });
    expect(within(row).getByRole("article", { name: "Film 1" })).toBeVisible();
    expect(
      within(row).getByRole("button", { name: "Add a film to Next Up" }),
    ).toHaveFocus();
    expect(writes).toEqual([
      {
        id: 3,
        body:
          action === "leaving the watchlist"
            ? { user_on_watchlist: false, press: true, time_zone }
            : role === "textbox"
              ? { user_next_up: true, next_up_position: 1, time_zone }
              : { user_next_up: true, time_zone },
      },
    ]);
  },
);

it.each([
  { first: "pool", elsewhere: false },
  { first: "Next Up", elsewhere: false },
  { first: "pool", elsewhere: true },
] as const)(
  "keeps focus when ranking the only film and $first answers first (focus moves away: $elsewhere)",
  async ({ first, elsewhere }) => {
    const pool = holdRead(false);
    const nextUp = holdRead(true);
    const { user, writes } = startWatchlist(true, {
      held: [pool, nextUp],
      ranked: [],
    });
    const card = await poolCard(3);
    const number = within(card).getByRole("textbox", { name: placeName });
    const add = () =>
      screen.getByRole("button", { name: "Add a film to Next Up" });
    const button = add();
    const emptyPage = () => screen.queryByText("Your watchlist is empty");
    const ranked = () =>
      within(screen.getByRole("region", { name: "Next Up" })).getByRole(
        "article",
        { name: "Film 3" },
      );

    await tabTo(user, number);
    await user.keyboard("1{Enter}");
    await waitFor(() => expect(pool.started && nextUp.started).toBe(true));
    expect(number).toHaveFocus();
    expect(emptyPage()).not.toBeInTheDocument();

    if (first === "pool") {
      pool.response.release();
      await waitFor(() => expect(card).not.toBeInTheDocument());
      expect(emptyPage()).not.toBeInTheDocument();
      expect(button).toHaveFocus();
    } else {
      nextUp.response.release();
      await waitFor(() => expect(ranked()).toBeVisible());
      expect(number).toHaveFocus();
    }
    expect(emptyPage()).not.toBeInTheDocument();

    const after = screen.getByRole("button", { name: "After Watchlist" });
    if (elsewhere) await user.click(after);
    const last = first === "pool" ? nextUp : pool;
    last.response.release();
    await waitFor(() => {
      expect(ranked()).toBeVisible();
      expect(card).not.toBeInTheDocument();
      expect(button).toBeInTheDocument();
    });
    expect(elsewhere ? after : add()).toHaveFocus();
    expect(emptyPage()).not.toBeInTheDocument();
    expect(writes).toEqual([
      { id: 3, body: { user_next_up: true, next_up_position: 1, time_zone } },
    ]);
  },
);

it("focuses the Watchlist heading when its last film leaves", async () => {
  const { user, writes } = startWatchlist(true, { ranked: [] });
  const card = await poolCard(3);
  const pressed = within(card).getByRole("button", { name: "Watchlist" });
  await tabTo(user, pressed);
  await user.keyboard("{Enter}");

  expect(await screen.findByText("Your watchlist is empty")).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Watchlist", level: 1 }),
  ).toHaveFocus();
  expect(writes).toEqual([
    { id: 3, body: { user_on_watchlist: false, press: true, time_zone } },
  ]);
});

it("reveals the skip link on focus and takes Enter to the pool", async () => {
  const { user } = startWatchlist();
  await poolCard(3);
  const skip = screen.getByRole("link", {
    name: "Skip to the rest of your watchlist",
  });
  const pool = screen.getByRole("region", { name: "Rest of your watchlist" });
  expect(getComputedStyle(skip).clipPath).toBe("inset(50%)");
  expect(pool.tabIndex).toBe(-1);
  await user.tab();
  expect(skip).toHaveFocus();
  expect(getComputedStyle(skip).clipPath).toBe("none");
  await user.keyboard("{Enter}");
  expect(pool).toHaveFocus();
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
