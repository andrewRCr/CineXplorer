import { useState } from "react";
import { beforeEach, expect, it } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import type { MoviePickerItem } from "@/types/movie";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { MoviePicker } from "../MoviePicker";

function Probe() {
  const [selected, setSelected] = useState<MoviePickerItem | null>(null);
  return (
    <>
      <MoviePicker onSelect={setSelected} />
      <output aria-label="Chosen film">{JSON.stringify(selected)}</output>
    </>
  );
}

const endpoint = `${apiBaseUrl}/movies/suggestions`;
const movies = (
  [
    [8, "Alpha", 2024, "/poster-ko.jpg"],
    [2, "Alpine", 2023, "/poster-ba.jpg"],
    [6, "Albatross", 2017, "/poster-so.jpg"],
    [1, "Alibi", 2021, "/poster-ta.jpg"],
    [5, "Alley", 2020, "/poster-mi.jpg"],
    [7, "Albatross Island", 2019, "/poster-ri.jpg"],
    [3, "Alchemy", 2025, "/poster-la.jpg"],
    [4, "Almanac", 2018, "/poster-ne.jpg"],
  ] as const
).map(([tmdb_id, title, year, poster_path]) =>
  createMockMovieSuggestion({
    tmdb_id,
    title,
    year,
    poster_path,
  }),
);
const searching = "Searching…";
const limited = "Too many searches. Wait a moment, then keep typing.";
const failed = "Search failed. Keep typing to try again.";
const empty = 'No films match "al".';

beforeEach(clearBrowserAuth);

it.each([
  {
    input: "keyboard",
    selected: {
      tmdbId: 2,
      title: "Alpine",
      year: "2023",
      posterPath: "/poster-ba.jpg",
    },
  },
  {
    input: "pointer",
    selected: {
      tmdbId: 5,
      title: "Alley",
      year: "2020",
      posterPath: "/poster-mi.jpg",
    },
  },
])(
  "shows all eight suggestions in response order and chooses a film by $input",
  async ({ input, selected }) => {
    server.use(
      http.get(endpoint, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.get("query") === "al" ? movies : [],
        ),
      ),
    );
    const user = userEvent.setup();
    render(<Probe />);
    const field = screen.getByRole("combobox", { name: "Film" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(field, "A");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(field, "L");
    const selectedName = `${selected.title} ${selected.year}`;
    const selectedOption = await screen.findByRole("option", {
      name: selectedName,
    });
    const list = within(screen.getByRole("listbox"));
    const options = list.getAllByRole("option");
    expect(options).toHaveLength(8);
    for (const [index, movie] of movies.entries()) {
      expect(options[index]).toHaveAccessibleName(
        `${movie.title} ${movie.year}`,
      );
      const option = list.getByRole("option", {
        name: `${movie.title} ${movie.year}`,
      });
      expect(option).toBeVisible();
      expect(within(option).getByText(movie.title)).toBeVisible();
      expect(within(option).getByText(String(movie.year))).toBeVisible();
      const poster = within(option).getByRole("presentation");
      expect(poster).toBeVisible();
      expect(poster).toHaveAttribute(
        "src",
        `https://image.tmdb.org/t/p/w92${movie.poster_path}`,
      );
    }
    if (input === "keyboard")
      await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    else await user.click(selectedOption);
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Chosen film" }),
      ).toHaveTextContent(JSON.stringify(selected)),
    );
    await waitFor(() =>
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument(),
    );
    await user.click(field);
    const chosen = await screen.findByRole("option", { name: selectedName });
    expect(screen.getByRole("option", { name: "Alpha 2024" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(chosen).toHaveAttribute("aria-selected", "true");
    expect(within(chosen).getByLabelText("Selected")).toBeVisible();
  },
);

it("keeps the list closed below the normalized minimum", async () => {
  server.use(http.get(endpoint, () => HttpResponse.json(movies)));
  const user = userEvent.setup();
  render(<Probe />);
  const field = screen.getByRole("combobox", { name: "Film" });
  await user.click(field);
  await user.paste("\u0085A\u0085");
  expect(field).toHaveValue("\u0085A\u0085");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  await user.clear(field);
  await user.type(field, "AL");
  expect(
    await screen.findByRole("option", { name: "Alpha 2024" }),
  ).toBeVisible();
  await user.keyboard("{Backspace}");
  expect(field).toHaveValue("A");
  expect(field).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryAllByRole("option")).toHaveLength(0);
  await user.type(field, "L");
  expect(
    await screen.findByRole("option", { name: "Alpha 2024" }),
  ).toBeVisible();
});

it("shows searching until a response arrives", async () => {
  const held = gate();
  const requests: string[] = [];
  server.use(
    http.get(endpoint, async ({ request }) => {
      requests.push(new URL(request.url).searchParams.get("query") ?? "");
      await held.wait;
      return HttpResponse.json(movies);
    }),
  );
  const user = userEvent.setup();
  const view = render(<Probe />);
  try {
    await user.type(screen.getByRole("combobox", { name: "Film" }), "al");
    await waitFor(() => expect(requests).toEqual(["al"]));
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.queryByText(empty)).not.toBeInTheDocument();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    held.release();
    expect(
      await screen.findByRole("option", { name: "Alpha 2024" }),
    ).toBeVisible();
    expect(screen.queryByText(searching)).not.toBeInTheDocument();
  } finally {
    held.release();
    view.unmount();
  }
});

it.each([
  { kind: "empty", status: 200, message: empty },
  { kind: "bad request", status: 400, message: failed },
  { kind: "failed", status: 503, message: failed },
  { kind: "limited", status: 429, message: limited },
])(
  "shows only the $kind outcome and recovers when the user appends a letter",
  async ({ status, message }) => {
    const requests: string[] = [];
    server.use(
      http.get(endpoint, ({ request }) => {
        const query = new URL(request.url).searchParams.get("query") ?? "";
        requests.push(query);
        if (query === "al") {
          return status === 200
            ? HttpResponse.json([])
            : HttpResponse.json({ detail: "Unavailable" }, { status });
        }
        return HttpResponse.json(query === "alp" ? movies : []);
      }),
    );
    const user = userEvent.setup();
    render(<Probe />);
    const field = screen.getByRole("combobox", { name: "Film" });
    await user.type(field, "al");
    expect(screen.getByText(searching)).toBeVisible();
    expect(await screen.findByText(message)).toBeVisible();
    for (const other of [searching, limited, failed, empty].filter(
      (text) => text !== message,
    )) {
      expect(screen.queryByText(other)).not.toBeInTheDocument();
    }
    expect(screen.queryAllByRole("option")).toHaveLength(0);

    await user.type(field, "p");
    expect(field).toHaveValue("alp");
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: "Alpha 2024" }),
    ).toBeVisible();
    expect(requests).toEqual(["al", "alp"]);
    expect(screen.queryByText(searching)).not.toBeInTheDocument();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  },
);

it("shows only searching when the user immediately returns to a limited text", async () => {
  const held = gate();
  const requests: string[] = [];
  server.use(
    http.get(endpoint, async ({ request }) => {
      requests.push(new URL(request.url).searchParams.get("query") ?? "");
      if (requests.length === 1) {
        return HttpResponse.json({ detail: "Unavailable" }, { status: 429 });
      }
      await held.wait;
      return HttpResponse.json(movies);
    }),
  );
  const user = userEvent.setup();
  render(<Probe />);
  const field = screen.getByRole("combobox", { name: "Film" });
  try {
    await user.type(field, "al");
    expect(await screen.findByText(limited)).toBeVisible();
    await user.keyboard("p{Backspace}");
    expect(field).toHaveValue("al");
    expect(requests).toEqual(["al"]);
    const list = within(screen.getByRole("listbox"));
    expect(list.getAllByRole("status")).toHaveLength(1);
    expect(list.getByRole("status")).toHaveTextContent(/^Searching…$/);
    expect(list.getByText(searching)).toBeVisible();
    await waitFor(() => expect(requests).toEqual(["al", "al"]));
    expect(list.getAllByRole("status")).toHaveLength(1);
    expect(list.getByRole("status")).toHaveTextContent(/^Searching…$/);
    expect(list.queryAllByRole("option")).toHaveLength(0);

    held.release();
    expect(
      await list.findByRole("option", { name: "Alpha 2024" }),
    ).toBeVisible();
    expect(list.queryByRole("status")).not.toBeInTheDocument();
  } finally {
    held.release();
  }
});

it("keeps searching offline and shows films after reconnecting", async () => {
  const requests: string[] = [];
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(new URL(request.url).searchParams.get("query") ?? "");
      return HttpResponse.json(movies);
    }),
  );
  const client = new QueryClient();
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  act(() => window.dispatchEvent(new Event("offline")));
  try {
    await user.type(screen.getByRole("combobox", { name: "Film" }), "al");
    await waitFor(() => {
      expect(
        client
          .getQueryCache()
          .getAll()
          .some((query) => query.state.fetchStatus === "paused"),
      ).toBe(true);
    });
    expect(requests).toEqual([]);
    expect(screen.queryByText(empty)).not.toBeInTheDocument();
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);

    act(() => window.dispatchEvent(new Event("online")));
    expect(
      await screen.findByRole("option", { name: "Alpha 2024" }),
    ).toBeVisible();
    expect(requests).toEqual(["al"]);
    expect(screen.queryByText(searching)).not.toBeInTheDocument();
    expect(screen.queryByText(empty)).not.toBeInTheDocument();
  } finally {
    act(() => window.dispatchEvent(new Event("online")));
  }
});

it("clears kept rows when an empty answer arrives for a related search", async () => {
  const held = gate();
  const requests: string[] = [];
  server.use(
    http.get(endpoint, async ({ request }) => {
      const query = new URL(request.url).searchParams.get("query") ?? "";
      requests.push(query);
      if (query === "al") return HttpResponse.json(movies);
      await held.wait;
      return HttpResponse.json([]);
    }),
  );
  const user = userEvent.setup();
  render(<Probe />);
  const field = screen.getByRole("combobox", { name: "Film" });
  try {
    await user.type(field, "al");
    await screen.findByRole("option", { name: "Alpha 2024" });
    await user.type(field, "z");
    expect(screen.getByRole("option", { name: "Alpha 2024" })).toBeVisible();
    await waitFor(() => expect(requests).toEqual(["al", "alz"]));
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.getByRole("option", { name: "Alpha 2024" })).toBeVisible();
    expect(screen.queryByText('No films match "alz".')).not.toBeInTheDocument();

    held.release();
    expect(await screen.findByText('No films match "alz".')).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.queryByText(searching)).not.toBeInTheDocument();
  } finally {
    held.release();
  }
});

it("retries the same failed text while keeping its related films hidden", async () => {
  const held = gate();
  const recovered = createMockMovieSuggestion({
    tmdb_id: 9,
    title: "Alphabet",
    year: 2022,
  });
  let reads = 0;
  server.use(
    http.get(endpoint, async ({ request }) => {
      const query = new URL(request.url).searchParams.get("query");
      if (query !== "alp") return HttpResponse.json(movies);
      if (++reads === 1) {
        return HttpResponse.json({ detail: "Unavailable" }, { status: 429 });
      }
      await held.wait;
      return HttpResponse.json([recovered]);
    }),
  );
  const user = userEvent.setup();
  render(<Probe />);
  const field = screen.getByRole("combobox", { name: "Film" });
  try {
    await user.type(field, "al");
    await screen.findByRole("option", { name: "Alpha 2024" });
    await user.type(field, "p");
    expect(await screen.findByText(limited)).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);

    await user.clear(field);
    await user.type(field, "al");
    await screen.findByRole("option", { name: "Alpha 2024" });
    await waitFor(() =>
      expect(screen.queryByText(searching)).not.toBeInTheDocument(),
    );
    await user.type(field, "p");
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    await waitFor(() => expect(reads).toBe(2));
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);

    held.release();
    expect(
      await screen.findByRole("option", { name: "Alphabet 2022" }),
    ).toBeVisible();
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(reads).toBe(2);
  } finally {
    held.release();
  }
});
