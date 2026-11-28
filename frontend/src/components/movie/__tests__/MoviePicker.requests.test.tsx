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
import { clearBrowserAuth } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { endpoint, movies, Probe } from "./MoviePicker.helpers";

const searching = "Searching…";
const limited = "Too many searches. Wait a moment, then keep typing.";
const failed = "Search failed. Keep typing to try again.";
const empty = 'No films match "al".';

beforeEach(clearBrowserAuth);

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
