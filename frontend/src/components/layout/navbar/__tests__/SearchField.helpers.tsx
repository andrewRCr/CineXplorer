import { useState } from "react";
import { ChakraProvider } from "@chakra-ui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router";
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { BackToCollectionLink } from "@/components/navigation/BackToCollectionLink";
import SearchField from "@/components/layout/navbar/SearchField";
import { apiBaseUrl } from "@/config/baseUrls";
import { movieSuggestionsQuery } from "@/lib/queries";
import { styleSystem } from "@tests/helpers/theme-styles";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

// eslint-disable-next-line react-refresh/only-export-components
function Example({ autoFocus = false }) {
  const location = useLocation();
  const [submitted, setSubmitted] = useState(0);
  return (
    <>
      <SearchField
        autoFocus={autoFocus}
        onSubmit={() => setSubmitted((n) => n + 1)}
      />
      <output aria-label="Location">
        {location.pathname}
        {location.search}
      </output>
      <output aria-label="Submissions">{submitted}</output>
      {location.pathname.startsWith("/movie/") && (
        <BackToCollectionLink
          searchParams={new URLSearchParams(location.search)}
        />
      )}
      <button>Elsewhere</button>
    </>
  );
}

export function renderField(autoFocus = false, withAnnouncer = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <ChakraProvider value={styleSystem}>
        <MemoryRouter>
          <Example autoFocus={autoFocus} />
          {withAnnouncer && <LiveAnnouncer />}
        </MemoryRouter>
      </ChakraProvider>
    </QueryClientProvider>,
  );
  return client;
}

export function renderWithAnnouncements() {
  // Testing Library detects fake clocks through the Jest timer API.
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const client = renderField(false, true);
  return {
    client,
    user: userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync }),
    region: screen.getByRole("status", { name: "" }),
  };
}

export const advance = (ms: number) =>
  act(() => vi.advanceTimersByTimeAsync(ms));

export async function receiveWithFakeTimers(
  held: ReturnType<typeof holdSuggestions>,
  settled: () => boolean,
) {
  held.release();
  // Let Query deliver its notification and React render it under the fake clock.
  for (let elapsed = 0; elapsed < 1000 && !settled(); elapsed += 5) {
    await advance(5);
  }
  expect(settled(), "The suggestion answer settled").toBe(true);
}

export const searchField = () =>
  screen.getByRole<HTMLInputElement>("combobox", { name: "Search films" });
export const searchButton = () =>
  screen.getByRole("button", { name: "Search" });
export const elsewhere = () =>
  screen.getByRole("button", { name: "Elsewhere" });

export const alien = createMockMovieSuggestion({
  title: "Alien",
  year: 1979,
  poster_path: "/alien.jpg",
});
export const aliens = createMockMovieSuggestion({
  tmdb_id: 2,
  title: "Aliens",
  year: 1986,
});

export function holdSuggestions(
  text: string,
  response: Response = HttpResponse.json([alien]),
) {
  const requested = gate();
  const held = gate();
  server.use(
    http.get(`${apiBaseUrl}/movies/suggestions`, async ({ request }) => {
      if (new URL(request.url).searchParams.get("query") !== text) return;
      requested.release();
      await held.wait;
      return response;
    }),
  );
  return { requested: requested.wait, release: held.release };
}

export async function deliverSuggestions(
  client: QueryClient,
  text: string,
  held: ReturnType<typeof holdSuggestions>,
  status: "success" | "error" = "success",
) {
  const { queryKey } = movieSuggestionsQuery(text);
  // A closed list has no DOM signal when a pending answer has been rendered.
  held.release();
  await waitFor(() =>
    expect(client.getQueryState(queryKey)).toMatchObject({
      status,
      fetchStatus: "idle",
    }),
  );
}

export function expectClosed() {
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(searchField()).toHaveAttribute("aria-expanded", "false");
  expect(searchField()).not.toHaveAttribute("aria-controls");
}

export async function expectOpen(titleAndYear = "Alien 1979") {
  const list = await screen.findByRole("listbox");
  expect(screen.getByRole("search")).toContainElement(list);
  expect(list.id).not.toBe("");
  expect(searchField()).toHaveAttribute("aria-expanded", "true");
  expect(searchField()).toHaveAttribute("aria-controls", list.id);
  await waitFor(() =>
    expect(suggestionRows(list)[0]).toHaveTextContent(titleAndYear),
  );
  return list;
}

export const compositionSignals = [
  { isComposing: true },
  { isComposing: false, keyCode: 229 },
] satisfies KeyboardEventInit[];

export function keyDown(
  input: HTMLElement,
  key: string,
  init: KeyboardEventInit = {},
) {
  const event = createEvent.keyDown(input, { key, ...init });
  fireEvent(input, event);
  return event;
}

export const suggestionRows = (list: HTMLElement) =>
  within(list).getAllByRole("option");

export const suggestionRow = (list: HTMLElement, name: string) =>
  within(list).getByRole("option", { name });

export function expectHighlight(list: HTMLElement, title?: string) {
  const options = within(list);
  const input = searchField();
  if (title === undefined) {
    expect(
      options.queryByRole("option", { selected: true }),
    ).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-activedescendant");
  } else {
    const row = options.getByRole("option", { selected: true });
    expect(row).toHaveAccessibleName(title);
    expect(row.id).not.toBe("");
    expect(input).toHaveAttribute("aria-activedescendant", row.id);
  }
}
