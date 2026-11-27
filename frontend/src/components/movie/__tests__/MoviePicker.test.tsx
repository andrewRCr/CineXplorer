import { useState } from "react";
import { beforeEach, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@tests/helpers/test-renderer";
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
const movies = [
  "Alpha",
  "Alpine",
  "Albatross",
  "Alibi",
  "Alley",
  "Albatross Island",
  "Alchemy",
  "Almanac",
].map((title, index) =>
  createMockMovieSuggestion({ tmdb_id: index + 1, title, year: 2024 - index }),
);
const searching = "Searching…";
const limited = "Too many searches. Wait a moment, then keep typing.";
const failed = "Search failed. Keep typing to try again.";
const empty = 'No films match "al".';

beforeEach(clearBrowserAuth);

it.each(["keyboard", "pointer"])(
  "shows all eight suggestions and chooses a film by %s",
  async (input) => {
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
    const first = await screen.findByRole("option", { name: "Alpha 2024" });
    const list = within(screen.getByRole("listbox"));
    expect(list.getAllByRole("option")).toHaveLength(8);
    expect(list.getByRole("option", { name: "Alpine 2023" })).toBeVisible();
    expect(list.getByRole("option", { name: "Almanac 2017" })).toBeVisible();
    expect(within(first).getByText("2024")).toBeVisible();
    if (input === "keyboard") await user.keyboard("{ArrowDown}{Enter}");
    else await user.click(first);
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Chosen film" }),
      ).toHaveTextContent(
        JSON.stringify({
          tmdbId: 1,
          title: "Alpha",
          year: "2024",
          posterPath: "/test-poster.jpg",
        }),
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument(),
    );
    await user.click(field);
    const chosen = await screen.findByRole("option", { name: "Alpha 2024" });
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
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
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
  { kind: "failed", status: 503, message: failed },
  { kind: "limited", status: 429, message: limited },
])(
  "shows the $kind result in message order and recovers on another search",
  async ({ status, message }) => {
    let attempts = 0;
    server.use(
      http.get(endpoint, ({ request }) => {
        const query = new URL(request.url).searchParams.get("query");
        if (query === "al" && ++attempts === 1) {
          return status === 200
            ? HttpResponse.json([])
            : HttpResponse.json({ detail: "Unavailable" }, { status });
        }
        return HttpResponse.json(movies);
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

    if (status === 200) {
      await user.type(field, "p");
    } else {
      // Re-enter the failed text during its new pause while its error is still held.
      await user.clear(field);
      await user.type(field, "AL");
    }
    expect(screen.getByText(searching)).toBeVisible();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: "Alpha 2024" }),
    ).toBeVisible();
  },
);
