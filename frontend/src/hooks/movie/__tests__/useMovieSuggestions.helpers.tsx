import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { queryClient } from "@/lib/queryClient";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { server } from "@tests/mocks/server";
import { useMovieSuggestions } from "../useMovieSuggestions";

const endpoint = `${apiBaseUrl}/movies/suggestions`;
export const iron = {
  tmdb_id: 1,
  title: "The Iron Giant",
  year: 1999,
  poster_path: "/iron.jpg",
  directors: ["Brad Bird"],
};
export const alien = {
  tmdb_id: 2,
  title: "Alien",
  year: 1979,
  poster_path: "/alien.jpg",
  directors: ["Ridley Scott"],
};
export const ali = {
  tmdb_id: 8489,
  title: "Ali",
  year: 2001,
  poster_path: "/ali.jpg",
  directors: [],
};
export const ironItems = [
  {
    tmdbId: 1,
    title: "The Iron Giant",
    year: "1999",
    posterPath: "/iron.jpg",
    directors: ["Brad Bird"],
  },
];
export const alienItems = [
  {
    tmdbId: 2,
    title: "Alien",
    year: "1979",
    posterPath: "/alien.jpg",
    directors: ["Ridley Scott"],
  },
];
export const aliItems = [
  {
    tmdbId: 8489,
    title: "Ali",
    year: "2001",
    posterPath: "/ali.jpg",
    directors: [],
  },
];

export function setupSuggestionTests() {
  beforeEach(() => {
    clearBrowserAuth();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    toaster.remove();
    vi.useRealTimers();
  });
}

export async function advance(ms: number) {
  await act(async () => vi.advanceTimersByTimeAsync(ms));
}

export async function waitForEvent(happened: () => boolean) {
  // Advance scheduled notifications inside act while waiting for the event.
  for (let elapsed = 0; elapsed < 1000 && !happened(); elapsed++) {
    await advance(1);
  }
}

export async function waitForSearch(view: ReturnType<typeof field>) {
  await waitForEvent(() => !view.result.current.isSearching);
  expect(view.result.current.isSearching).toBe(false);
}

export async function waitForRequests(texts: string[], expected: string[]) {
  await waitForEvent(() => texts.length >= expected.length);
  expect(texts).toEqual(expected);
}

export function watchRequests(
  respond: (text: string, request: Request) => Response | Promise<Response>,
) {
  const texts: string[] = [];
  server.use(
    http.get(endpoint, ({ request }) => {
      const text = new URL(request.url).searchParams.get("query") ?? "";
      texts.push(text);
      return respond(text, request);
    }),
  );
  return texts;
}

export const refuse = (status: number) =>
  HttpResponse.json({ detail: "Unavailable" }, { status });

export function appQueryClient() {
  const client = new QueryClient({
    defaultOptions: queryClient.getDefaultOptions(),
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }
  return Wrapper;
}

export function field(text: string, wrapper = TestProviders) {
  const { result, rerender, unmount } = renderHook(
    ({ text }) => useMovieSuggestions(text),
    { initialProps: { text }, wrapper },
  );
  return { result, type: (text: string) => rerender({ text }), unmount };
}

export async function fieldWithStaleAlienAnswer(
  wrapper: ReturnType<typeof appQueryClient>,
) {
  const view = field("alien", wrapper);
  await advance(300);
  await waitForSearch(view);
  expect(view.result.current.items).toEqual(alienItems);
  await advance(5 * 60 * 1000 + 1);
  return view;
}
