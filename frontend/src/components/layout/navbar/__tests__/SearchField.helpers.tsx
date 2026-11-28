import { useState } from "react";
import { ChakraProvider } from "@chakra-ui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router";
import {
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect } from "vitest";
import { http, HttpResponse } from "msw/http";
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

export function renderField(autoFocus = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <ChakraProvider value={styleSystem}>
        <MemoryRouter>
          <Example autoFocus={autoFocus} />
        </MemoryRouter>
      </ChakraProvider>
    </QueryClientProvider>,
  );
  return client;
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
  expect(within(list).getAllByRole("option")[0]).toHaveTextContent(
    titleAndYear,
  );
  return list;
}

export function keyDown(input: HTMLElement, key: string, isComposing = false) {
  const event = createEvent.keyDown(input, { key, isComposing });
  fireEvent(input, event);
  return event;
}

export const suggestionRows = (list: HTMLElement) =>
  within(list).getAllByRole("option");

export const suggestionRow = (list: HTMLElement, name: string) =>
  within(list).getByRole("option", { name });

export function expectHighlight(list: HTMLElement, title?: string) {
  const selected = within(list).queryAllByRole("option", { selected: true });
  if (title === undefined) {
    expect(selected).toHaveLength(0);
  } else {
    expect(selected).toHaveLength(1);
    expect(selected[0]).toHaveTextContent(title);
  }
}
