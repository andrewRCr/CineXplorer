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

async function waitForEvent(happened: () => boolean) {
  // Advance scheduled notifications inside act while waiting for the event.
  for (let elapsed = 0; elapsed < 1000 && !happened(); elapsed++) {
    await advance(1);
  }
}

async function waitForSearch(view: ReturnType<typeof field>) {
  await waitForEvent(() => !view.result.current.isSearching);
  expect(view.result.current.isSearching).toBe(false);
}

async function waitForRequests(texts: string[], expected: string[]) {
  await waitForEvent(() => texts.length >= expected.length);
  expect(texts).toEqual(expected);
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

it.each([
  { age: "just inside", fresh: true },
  { age: "just after", fresh: false },
])(
  "uses the normalized cache key $age the five-minute window",
  async ({ fresh }) => {
    const freshFor = 5 * 60 * 1000;
    const texts = watchRequests((text) =>
      HttpResponse.json(text === "other" ? [alien] : [iron]),
    );
    const view = field(" \u0085A\u0085 ", appQueryClient());
    await advance(400);
    expect(view.result.current.isSearching).toBe(false);

    view.type(" The  Iron");
    expect(view.result.current.isSearching).toBe(true);
    await advance(300);
    const requestedAt = Date.now();
    await waitForSearch(view);
    const answeredBy = Date.now();
    expect(texts).toEqual(["the iron"]);
    expect(view.result.current.items).toEqual(ironItems);

    view.type("OTHER");
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);

    // The answer arrived between these two clock readings.
    const revisitAt = fresh
      ? requestedAt + freshFor - 1
      : answeredBy + freshFor + 1;
    vi.setSystemTime(revisitAt - 300);
    view.type("the iron ");
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(ironItems);
    expect(texts).toEqual(
      fresh ? ["the iron", "other"] : ["the iron", "other", "the iron"],
    );
  },
);

it.each([
  { change: "edge spacing", first: " ab", edit: " ab ", query: "ab", at: 300 },
  {
    change: "inner spacing",
    first: " The  Iron",
    edit: " The Iron",
    query: "the iron",
    at: 300,
  },
  {
    change: "case",
    first: " The Iron",
    edit: " the iron",
    query: "the iron",
    at: 300,
  },
  {
    change: "the normalized text",
    first: "al",
    edit: "ali",
    query: "ali",
    at: 500,
  },
])(
  "sends $query at $at ms when the edit changes $change",
  async ({ first, edit, query, at }) => {
    const startedAt = Date.now();
    const sent: { text: string; elapsed: number }[] = [];
    watchRequests((text) => {
      sent.push({ text, elapsed: Date.now() - startedAt });
      return HttpResponse.json([iron]);
    });
    const view = field(first);
    await advance(200);
    view.type(edit);
    await advance(99);
    await advance(1);
    if (at === 500) {
      await advance(199);
      await advance(1);
    }
    await waitForSearch(view);
    expect(sent).toEqual([{ text: query, elapsed: at }]);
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
  {
    kind: "contains without starting with",
    first: "iron",
    next: "the iron",
    keeps: false,
  },
  {
    kind: "is contained without being a prefix of",
    first: "the iron",
    next: "iron",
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
      await advance(300);
      await waitForSearch(view);
      expect(view.result.current.items).toEqual(ironItems);
      view.type(next);
      expect(view.result.current.items).toEqual(keeps ? ironItems : []);
      expect(view.result.current.isSearching).toBe(true);
      await advance(300);
      await waitForEvent(() => texts.length >= 2);
      expect(texts).toHaveLength(2);
      expect(view.result.current.items).toEqual(keeps ? ironItems : []);
      expect(view.result.current.isSearching).toBe(true);
      held.release();
      await waitForSearch(view);
      expect(view.result.current.items).toEqual(alienItems);
      expect(view.result.current.isSearching).toBe(false);
    } finally {
      held.release();
    }
  },
);

it("hides the films immediately when the normalized text drops below two characters", async () => {
  const texts = watchRequests(() => HttpResponse.json([alien]));
  const view = field("alien");
  await advance(300);
  await waitForSearch(view);
  expect(view.result.current.items).toEqual(alienItems);

  view.type(" \u0085A\u0085 ");
  expect(view.result.current.items).toEqual([]);
  expect(view.result.current.isSearching).toBe(false);
  await advance(300);
  expect(view.result.current.items).toEqual([]);
  expect(view.result.current.isSearching).toBe(false);

  view.type("AL");
  await advance(300);
  await waitForSearch(view);
  expect(view.result.current.items).toEqual(alienItems);
  expect(texts).toEqual(["alien", "al"]);
});

it("replaces kept films when a related search answers with no films", async () => {
  const held = gate();
  const texts = watchRequests(async (text) => {
    if (text === "the iron") return HttpResponse.json([iron]);
    await held.wait;
    return HttpResponse.json([]);
  });
  const view = field("the iron");
  try {
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(ironItems);
    view.type("the iron z");
    expect(view.result.current.items).toEqual(ironItems);
    await advance(300);
    await waitForRequests(texts, ["the iron", "the iron z"]);
    expect(view.result.current.items).toEqual(ironItems);
    held.release();
    await waitForSearch(view);
    expect(view.result.current.items).toEqual([]);

    view.type("the iron za");
    expect(view.result.current.items).toEqual([]);
    expect(view.result.current.isSearching).toBe(true);
  } finally {
    held.release();
  }
});

it.each(["the iron gi", "the iron m"])(
  "takes no films from a failed first read and keeps the last answer for %s",
  async (next) => {
    const held = gate();
    const texts = watchRequests(async (text) => {
      if (text === "the iron") return HttpResponse.json([iron]);
      if (text === "the iron g") return refuse(503);
      await held.wait;
      return HttpResponse.json([alien]);
    });
    const view = field(" The  Iron");
    try {
      await advance(300);
      await waitForSearch(view);
      expect(view.result.current.items).toEqual(ironItems);
      view.type("THE IRON G ");
      expect(view.result.current.items).toEqual(ironItems);
      await advance(300);
      await waitForSearch(view);
      expect(view.result.current).toEqual({
        items: [],
        isSearching: false,
        isError: true,
        isLimited: false,
      });

      view.type(next);
      expect(view.result.current).toEqual({
        items: ironItems,
        isSearching: true,
        isError: false,
        isLimited: false,
      });
      await advance(300);
      await waitForRequests(texts, ["the iron", "the iron g", next]);
      expect(view.result.current.items).toEqual(ironItems);
      held.release();
      await waitForSearch(view);
      expect(view.result.current.items).toEqual(alienItems);
    } finally {
      held.release();
    }
  },
);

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
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(ironItems);
    await advance(5 * 60 * 1000);
    view.type(" ALIEN ");
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);
    view.type("THE IRON ");
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: true,
      isLimited: true,
    });

    view.type(" the  iron g ");
    expect(view.result.current.items).toEqual(ironItems);
    await advance(300);
    await waitForRequests(texts, [
      "the iron",
      "alien",
      "the iron",
      "the iron g",
    ]);
    expect(view.result.current.items).toEqual(ironItems);
    view.type(" Alien  S ");
    expect(view.result.current.items).toEqual([]);
    await advance(300);
    expect(view.result.current.items).toEqual([]);
    await waitForRequests(texts, [
      "the iron",
      "alien",
      "the iron",
      "the iron g",
      "alien s",
    ]);
    held.release();
    await waitForSearch(view);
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
  const startedAt = Date.now();
  const sent: [string, number][] = [];
  watchRequests((text) => {
    sent.push([text, Date.now()]);
    return text === "ab" ? refuse(429) : HttpResponse.json([alien]);
  });
  const view = field(" AB ");
  await advance(300);
  await waitForSearch(view);
  expect(view.result.current.isError).toBe(true);
  view.type("");
  expect(view.result.current.items).toEqual([]);
  expect(view.result.current.isError).toBe(false);
  await advance(100);
  const editedAt = Date.now();
  view.type(" CD ");
  await advance(299);
  expect(sent.map(([text]) => text)).toEqual(["ab"]);
  await advance(1);
  await waitForSearch(view);
  expect(sent).toEqual([
    ["ab", startedAt + 300],
    ["cd", editedAt + 300],
  ]);
  expect(view.result.current.items).toEqual(alienItems);
});

it("does not retry a server failure under the app's query defaults", async () => {
  const texts = watchRequests(() => refuse(503));
  const view = field(" ALIEN ", appQueryClient());
  await advance(300);
  await waitForSearch(view);
  await advance(4000);
  expect(texts).toEqual(["alien"]);
  expect(view.result.current.isError).toBe(true);
});

it("does not show a server-error toast under the app's query defaults", async () => {
  const texts = watchRequests(() => refuse(503));
  const view = field(" ALIEN ", appQueryClient());
  await advance(300);
  await waitForSearch(view);
  expect(texts).toEqual(["alien"]);
  expect(view.result.current.isError).toBe(true);
  expect(toaster.getVisibleToasts()).toHaveLength(0);
});

it("aborts an unshared request when the next request begins", async () => {
  const held = gate();
  let signal: AbortSignal | undefined;
  const events: string[] = [];
  const startedAt = Date.now();
  const sentAt: number[] = [];
  const texts = watchRequests(async (text, request) => {
    sentAt.push(Date.now());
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
    await advance(300);
    await waitForRequests(texts, ["the iron"]);
    expect(signal?.aborted).toBe(false);
    const editedAt = Date.now();
    view.type(" ALIEN ");
    await advance(299);
    expect(texts).toEqual(["the iron"]);
    expect(signal?.aborted).toBe(false);
    await advance(1);
    await waitForRequests(texts, ["the iron", "alien"]);
    expect(sentAt).toEqual([startedAt + 300, editedAt + 300]);
    expect(events).toEqual(["older request aborted", "new request received"]);
    expect(signal?.aborted).toBe(true);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);
  } finally {
    held.release();
  }
});

it("shares a request between fields and lets the other field finish when one moves on", async () => {
  const held = gate();
  let signal: AbortSignal | undefined;
  const startedAt = Date.now();
  const sentAt: number[] = [];
  const texts = watchRequests(async (text, request) => {
    sentAt.push(Date.now());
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
    await advance(300);
    await waitForRequests(texts, ["the iron"]);
    expect(view.result.current.second.isSearching).toBe(true);
    const editedAt = Date.now();
    view.rerender({ first: " ALIEN " });
    await advance(299);
    expect(texts).toEqual(["the iron"]);
    expect(signal?.aborted).toBe(false);
    await advance(1);
    await waitForRequests(texts, ["the iron", "alien"]);
    expect(sentAt).toEqual([startedAt + 300, editedAt + 300]);
    expect(signal?.aborted).toBe(false);
    await waitForEvent(() => !view.result.current.first.isSearching);
    expect(view.result.current.first.isSearching).toBe(false);
    expect(view.result.current.first.items).toEqual(alienItems);
    held.release();
    await waitForEvent(() => !view.result.current.second.isSearching);
    expect(view.result.current.second.isSearching).toBe(false);
    expect(view.result.current.second.items).toEqual(ironItems);
  } finally {
    held.release();
  }
});

it.each([400, 429, 503])(
  "reports a %i response as an error and only a 429 as limited",
  async (status) => {
    const texts = watchRequests(() => refuse(status));
    const view = field(" ALIEN ");
    await advance(300);
    await waitForSearch(view);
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
  await advance(300);
  await waitForSearch(view);
  expect(view.result.current.items).toEqual(alienItems);
  expect(texts).toEqual(["alien", "alien"]);
  expect(events).toEqual(["original read", "renewed", "renewed read"]);
});

it("hides films through a retry after returning from a related answer", async () => {
  let alienReads = 0;
  const held = gate();
  const texts = watchRequests(async (text) => {
    if (text === "ali") return HttpResponse.json([alien]);
    if (++alienReads === 1) return refuse(429);
    await held.wait;
    return HttpResponse.json([iron]);
  });
  const view = field("ali", appQueryClient());
  try {
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);
    view.type("alien");
    expect(view.result.current.items).toEqual(alienItems);
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.isLimited).toBe(true);
    expect(view.result.current.items).toEqual([]);
    view.type("ali");
    expect(view.result.current.items).toEqual(alienItems);
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);

    view.type("alien");
    await advance(299);
    expect(texts).toEqual(["ali", "alien"]);
    expect(view.result.current.isSearching).toBe(true);
    expect(view.result.current.items).toEqual([]);
    await advance(1);
    await waitForRequests(texts, ["ali", "alien", "alien"]);
    expect(view.result.current.isSearching).toBe(true);
    expect(view.result.current.items).toEqual([]);

    held.release();
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(ironItems);
    expect(view.result.current.isError).toBe(false);
  } finally {
    held.release();
  }
});

it.each([
  { path: "clearing and retyping", next: "" },
  { path: "shortening from a longer text", next: "aliens" },
  { path: "extending from a shorter text", next: "ali" },
])(
  "hides stale films after a failed refetch when returning by $path",
  async ({ next }) => {
    let alienReads = 0;
    const held = gate();
    const texts = watchRequests(async (text) => {
      if (text !== "alien") {
        await held.wait;
        return HttpResponse.json([]);
      }
      if (++alienReads === 1) return HttpResponse.json([alien]);
      if (alienReads === 2) return refuse(429);
      await held.wait;
      return HttpResponse.json([iron]);
    });
    const view = field("alien", appQueryClient());
    try {
      await advance(300);
      await waitForSearch(view);
      expect(view.result.current.items).toEqual(alienItems);
      await advance(5 * 60 * 1000);
      view.type("");
      await advance(300);
      view.type("alien");
      await advance(300);
      await waitForSearch(view);
      expect(view.result.current.isLimited).toBe(true);
      expect(view.result.current.items).toEqual([]);

      view.type(next);
      await advance(300);
      const previousReads = next
        ? ["alien", "alien", next]
        : ["alien", "alien"];
      if (next) await waitForRequests(texts, previousReads);
      expect(view.result.current.items).toEqual(next ? alienItems : []);
      view.type("alien");
      await advance(299);
      expect(texts).toEqual(previousReads);
      expect(view.result.current.isSearching).toBe(true);
      expect(view.result.current.items).toEqual([]);
      await advance(1);
      await waitForRequests(texts, [...previousReads, "alien"]);
      expect(view.result.current.isSearching).toBe(true);
      expect(view.result.current.items).toEqual([]);

      held.release();
      await waitForSearch(view);
      expect(view.result.current.items).toEqual(ironItems);
      expect(view.result.current.isError).toBe(false);
    } finally {
      held.release();
    }
  },
);

it("keeps searching while a read is queued offline and returns films on reconnect", async () => {
  const texts = watchRequests(() => HttpResponse.json([alien]));
  const view = field("", appQueryClient());
  act(() => window.dispatchEvent(new Event("offline")));
  try {
    view.type("alien");
    await advance(300);
    expect(texts).toEqual([]);
    expect(view.result.current).toEqual({
      items: [],
      isSearching: true,
      isError: false,
      isLimited: false,
    });
    act(() => window.dispatchEvent(new Event("online")));
    await waitForRequests(texts, ["alien"]);
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);
  } finally {
    act(() => window.dispatchEvent(new Event("online")));
  }
});
