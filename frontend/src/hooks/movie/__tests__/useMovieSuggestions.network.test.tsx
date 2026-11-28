import { act } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { expect, it } from "vitest";
import { toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { authHandlers, token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import {
  advance,
  alien,
  alienItems,
  appQueryClient,
  field,
  iron,
  ironItems,
  refuse,
  setupSuggestionTests,
  waitForRequests,
  waitForSearch,
  watchRequests,
} from "./useMovieSuggestions.helpers";

setupSuggestionTests();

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

it("reports a failed connection as an error after the request ends", async () => {
  const held = gate();
  const texts = watchRequests(async () => {
    await held.wait;
    return HttpResponse.error();
  });
  const view = field("alien", appQueryClient());
  try {
    await advance(300);
    await waitForRequests(texts, ["alien"]);
    expect(view.result.current).toEqual({
      items: [],
      isSearching: true,
      isError: false,
      isLimited: false,
    });
    held.release();
    await waitForSearch(view);
    expect(view.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: true,
      isLimited: false,
    });
  } finally {
    held.release();
  }
});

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
