import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { queryClient } from "@/lib/queryClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import { useMovieSuggestions } from "../useMovieSuggestions";

const endpoint = `${apiBaseUrl}/movies/suggestions`;
const realSetTimeout = globalThis.setTimeout;
const iron = {
  tmdb_id: 1,
  title: "The Iron Giant",
  year: 1999,
  poster_path: "/iron.jpg",
};
const alien = {
  tmdb_id: 2,
  title: "Alien",
  year: 1979,
  poster_path: "/alien.jpg",
};
const ironItems = [
  { tmdbId: 1, title: "The Iron Giant", year: "1999", posterPath: "/iron.jpg" },
];
const alienItems = [
  { tmdbId: 2, title: "Alien", year: "1979", posterPath: "/alien.jpg" },
];

beforeEach(() => {
  clearBrowserAuth();
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
});

afterEach(() => {
  toaster.remove();
  vi.useRealTimers();
});

async function advance(ms: number) {
  await act(async () => vi.advanceTimersByTimeAsync(ms));
}

async function flushNetwork() {
  // Let the intercepted transport reach MSW without advancing the debounce clock.
  await act(
    async () => new Promise<void>((resolve) => realSetTimeout(resolve, 30)),
  );
}

async function finishPause(ms = 300) {
  await advance(ms);
  // Query notifications are scheduled after the response arrives.
  await advance(10);
}

function watchRequests(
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

const refuse = (status: number) =>
  HttpResponse.json({ detail: "Unavailable" }, { status });

function appQueryClient() {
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

function field(text: string, wrapper = TestProviders) {
  const { result, rerender } = renderHook(
    ({ text }) => useMovieSuggestions(text),
    { initialProps: { text }, wrapper },
  );
  return { result, type: (text: string) => rerender({ text }) };
}

it("uses normalized text for the minimum, the request and the shared cache", async () => {
  const texts = watchRequests(() => HttpResponse.json([iron]));
  const view = field(" \u0085A\u0085 ", appQueryClient());
  await advance(400);
  expect(texts).toEqual([]);
  expect(view.result.current.isSearching).toBe(false);

  view.type(" The  Iron");
  expect(view.result.current.isSearching).toBe(true);
  await finishPause();
  expect(texts).toEqual(["the iron"]);
  expect(view.result.current.items).toEqual(ironItems);

  view.type("OTHER");
  await finishPause();
  view.type("the iron ");
  await finishPause();
  expect(view.result.current.items).toEqual(ironItems);
  expect(texts).toEqual(["the iron", "other"]);
});

it.each([
  { kind: "edge spacing", first: " ab", edit: " ab ", query: "ab" },
  {
    kind: "inner spacing",
    first: " The  Iron",
    edit: " The Iron",
    query: "the iron",
  },
  { kind: "case", first: " The Iron", edit: " the iron", query: "the iron" },
])(
  "starts at 300 ms despite a change only to $kind during the pause",
  async ({ first, edit, query }) => {
    const texts = watchRequests(() => HttpResponse.json([iron]));
    const view = field(first);
    await advance(200);
    view.type(edit);
    await advance(99);
    await flushNetwork();
    expect(texts).toEqual([]);
    await advance(1);
    await flushNetwork();
    expect(texts).toEqual([query]);
    await advance(10);
    expect(view.result.current.items).toEqual(ironItems);
  },
);

it.each([
  { kind: "extends", first: " The  Iron", next: "THE IRON G", keeps: true },
  { kind: "shortens", first: "THE  IRON G ", next: " the iron", keeps: true },
  {
    kind: "is unrelated to",
    first: " The  Iron",
    next: " AL IEN ",
    keeps: false,
  },
])(
  "keeps only related films when the next text $kind the last answer",
  async ({ first, next, keeps }) => {
    const held = gate();
    const texts = watchRequests(async () => {
      if (texts.length === 1) return HttpResponse.json([iron]);
      await held.wait;
      return HttpResponse.json([alien]);
    });
    const view = field(first);
    try {
      await finishPause();
      expect(view.result.current.items).toEqual(ironItems);
      view.type(next);
      expect(view.result.current.items).toEqual(keeps ? ironItems : []);
      expect(view.result.current.isSearching).toBe(true);
      await finishPause();
      expect(texts).toHaveLength(2);
      expect(view.result.current.items).toEqual(keeps ? ironItems : []);
      expect(view.result.current.isSearching).toBe(true);
      held.release();
      await advance(10);
      expect(view.result.current.items).toEqual(alienItems);
      expect(view.result.current.isSearching).toBe(false);

      view.type(" \u0085A\u0085 ");
      await finishPause();
      expect(view.result.current.items).toEqual([]);
      expect(view.result.current.isSearching).toBe(false);
      expect(texts).toHaveLength(2);
    } finally {
      held.release();
    }
  },
);

it("takes no films from a failed first read and keeps the last answer for a related text", async () => {
  const held = gate();
  const texts = watchRequests(async (text) => {
    if (text === "the iron") return HttpResponse.json([iron]);
    if (text === "the iron g") return refuse(503);
    await held.wait;
    return HttpResponse.json([alien]);
  });
  const view = field(" The  Iron");
  try {
    await finishPause();
    expect(view.result.current.items).toEqual(ironItems);
    view.type("THE IRON G ");
    expect(view.result.current.items).toEqual(ironItems);
    await finishPause();
    expect(view.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: true,
      isLimited: false,
    });

    view.type(" the  iron gi ");
    expect(view.result.current).toEqual({
      items: ironItems,
      isSearching: true,
      isError: false,
      isLimited: false,
    });
    await finishPause();
    expect(texts).toEqual(["the iron", "the iron g", "the iron gi"]);
    expect(view.result.current.items).toEqual(ironItems);
    held.release();
    await advance(10);
    expect(view.result.current.items).toEqual(alienItems);
  } finally {
    held.release();
  }
});

it("hides an answer after its refetch fails and keeps it only for texts related to that answer", async () => {
  const held = gate();
  let ironReads = 0;
  const texts = watchRequests(async (text) => {
    if (text === "the iron") {
      ironReads++;
      return ironReads === 1 ? HttpResponse.json([iron]) : refuse(429);
    }
    if (text === "alien") return HttpResponse.json([alien]);
    await held.wait;
    return HttpResponse.json([]);
  });
  const view = field(" The  Iron", appQueryClient());
  try {
    await finishPause();
    expect(view.result.current.items).toEqual(ironItems);
    await advance(5 * 60 * 1000);
    view.type(" ALIEN ");
    await finishPause();
    expect(view.result.current.items).toEqual(alienItems);
    view.type("THE IRON ");
    await finishPause();
    expect(view.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: true,
      isLimited: true,
    });

    view.type(" the  iron g ");
    expect(view.result.current.items).toEqual(ironItems);
    await finishPause();
    expect(view.result.current.items).toEqual(ironItems);
    view.type(" Alien  S ");
    expect(view.result.current.items).toEqual([]);
    await finishPause();
    expect(view.result.current.items).toEqual([]);
    expect(texts).toEqual([
      "the iron",
      "alien",
      "the iron",
      "the iron g",
      "alien s",
    ]);
    held.release();
    await advance(10);
    expect(view.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: false,
      isLimited: false,
    });
  } finally {
    held.release();
  }
});

it("does not restart a failed text when clearing is followed by a different text", async () => {
  const texts = watchRequests((text) =>
    text === "ab" ? refuse(429) : HttpResponse.json([alien]),
  );
  const view = field(" AB ");
  await finishPause();
  expect(view.result.current.isError).toBe(true);
  view.type("");
  expect(view.result.current.items).toEqual([]);
  expect(view.result.current.isError).toBe(false);
  await advance(100);
  view.type(" CD ");
  await advance(299);
  await flushNetwork();
  expect(texts).toEqual(["ab"]);
  await finishPause(1);
  expect(texts).toEqual(["ab", "cd"]);
  expect(view.result.current.items).toEqual(alienItems);
});

it("does not retry a server failure under the app's query defaults", async () => {
  const texts = watchRequests(() => refuse(503));
  const view = field(" ALIEN ", appQueryClient());
  await finishPause();
  await advance(4000);
  expect(texts).toEqual(["alien"]);
  expect(view.result.current.isError).toBe(true);
});

it("does not show a server-error toast under the app's query defaults", async () => {
  const texts = watchRequests(() => refuse(503));
  const view = field(" ALIEN ", appQueryClient());
  await finishPause();
  expect(texts).toEqual(["alien"]);
  expect(view.result.current.isError).toBe(true);
  expect(toaster.getVisibleToasts()).toHaveLength(0);
});

it("aborts an unshared request when the next request begins", async () => {
  const held = gate();
  let signal: AbortSignal | undefined;
  const events: string[] = [];
  const texts = watchRequests(async (text, request) => {
    if (text === "the iron") {
      signal = request.signal;
      signal.addEventListener("abort", () =>
        events.push("older request aborted"),
      );
      await held.wait;
      return HttpResponse.json([iron]);
    }
    events.push("new request received");
    return HttpResponse.json([alien]);
  });
  const view = field(" The  Iron");
  try {
    await finishPause();
    expect(texts).toEqual(["the iron"]);
    expect(signal?.aborted).toBe(false);
    view.type(" ALIEN ");
    await advance(299);
    await flushNetwork();
    expect(texts).toEqual(["the iron"]);
    expect(signal?.aborted).toBe(false);
    await finishPause(1);
    expect(texts).toEqual(["the iron", "alien"]);
    expect(events).toEqual(["older request aborted", "new request received"]);
    expect(signal?.aborted).toBe(true);
    expect(view.result.current.items).toEqual(alienItems);
  } finally {
    held.release();
  }
});

it("shares a request between fields and lets the other field finish when one moves on", async () => {
  const held = gate();
  let signal: AbortSignal | undefined;
  const texts = watchRequests(async (text, request) => {
    if (text === "the iron") {
      signal = request.signal;
      await held.wait;
      return HttpResponse.json([iron]);
    }
    return HttpResponse.json([alien]);
  });
  const view = renderHook(
    ({ first }) => ({
      first: useMovieSuggestions(first),
      second: useMovieSuggestions("the iron "),
    }),
    { initialProps: { first: " The  Iron" }, wrapper: TestProviders },
  );
  try {
    await finishPause();
    expect(texts).toEqual(["the iron"]);
    expect(view.result.current.second.isSearching).toBe(true);
    view.rerender({ first: " ALIEN " });
    await advance(299);
    await flushNetwork();
    expect(texts).toEqual(["the iron"]);
    expect(signal?.aborted).toBe(false);
    await finishPause(1);
    expect(texts).toEqual(["the iron", "alien"]);
    expect(signal?.aborted).toBe(false);
    expect(view.result.current.first.items).toEqual(alienItems);
    held.release();
    await advance(10);
    expect(view.result.current.second.items).toEqual(ironItems);
  } finally {
    held.release();
  }
});

it.each([429, 503])(
  "reports a %i response as an error and only a 429 as limited",
  async (status) => {
    const texts = watchRequests(() => refuse(status));
    const view = field(" ALIEN ");
    await finishPause();
    expect(texts).toEqual(["alien"]);
    expect(view.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: true,
      isLimited: status === 429,
    });
  },
);

it("renews a signed-in visitor after a 401 and returns the repeated read's films", async () => {
  authHandlers();
  const initial = token();
  const renewed = token(Math.floor(Date.now() / 1000) + 600);
  setAuthTokens(initial);
  const events: string[] = [];
  server.use(
    http.post(`${apiBaseUrl}/auth/refresh`, () => {
      events.push("renewed");
      return HttpResponse.json({ access_token: renewed });
    }),
  );
  const texts = watchRequests((_, request) => {
    const header = request.headers.get("Authorization");
    if (header === `Bearer ${renewed}`) {
      events.push("renewed read");
      return HttpResponse.json([alien]);
    }
    events.push(
      header === `Bearer ${initial}`
        ? "original read"
        : "unexpected credentials",
    );
    return refuse(401);
  });
  const view = field(" ALIEN ");
  await finishPause();
  // The renewal waits briefly for the CSRF cookie before posting.
  await flushNetwork();
  await advance(150);
  await flushNetwork();
  await advance(10);
  expect(view.result.current.items).toEqual(alienItems);
  expect(texts).toEqual(["alien", "alien"]);
  expect(events).toEqual(["original read", "renewed", "renewed read"]);
});
