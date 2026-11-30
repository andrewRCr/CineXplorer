import { renderHook } from "@testing-library/react";
import { HttpResponse } from "msw/http";
import { expect, it } from "vitest";
import { TestProviders } from "@tests/helpers/test-providers";
import { gate } from "@tests/helpers/web-locks";
import { useMovieSuggestions } from "../useMovieSuggestions";
import {
  advance,
  ali,
  aliItems,
  alien,
  alienItems,
  appQueryClient,
  field,
  iron,
  ironItems,
  refuse,
  setupSuggestionTests,
  waitForEvent,
  waitForRequests,
  waitForSearch,
  watchRequests,
} from "./useMovieSuggestions.helpers";

setupSuggestionTests();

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

it("hides a shared failure from the field that moved away before it completed", async () => {
  const firstResponse = gate();
  const retryResponse = gate();
  let alienReads = 0;
  const texts = watchRequests(async (text) => {
    if (text === "ali") return HttpResponse.json([ali]);
    if (++alienReads === 1) {
      await firstResponse.wait;
      return refuse(429);
    }
    await retryResponse.wait;
    return HttpResponse.json([alien]);
  });
  const wrapper = appQueryClient();
  const first = field("alien", wrapper);
  const second = field("alien", wrapper);
  try {
    await advance(300);
    await waitForRequests(texts, ["alien"]);
    first.type("ali");
    await advance(300);
    await waitForSearch(first);
    expect(first.result.current.items).toEqual(aliItems);

    first.type("alien");
    expect(first.result.current.items).toEqual(aliItems);
    firstResponse.release();
    await waitForSearch(second);
    expect(second.result.current.isLimited).toBe(true);
    expect(second.result.current.items).toEqual([]);
    expect(first.result.current.isSearching).toBe(true);
    expect
      .soft(first.result.current.items, "when the peer fails during the pause")
      .toEqual([]);
    first.type("ali");
    expect(first.result.current.items).toEqual(aliItems);
    first.type("alien");
    expect.soft(first.result.current.items, "during the pause").toEqual([]);
    await advance(300);
    await waitForRequests(texts, ["alien", "ali", "alien"]);
    expect.soft(first.result.current.items, "while retrying").toEqual([]);
    expect(second.result.current.items).toEqual([]);

    retryResponse.release();
    await waitForSearch(first);
    await waitForSearch(second);
    expect(first.result.current.items).toEqual(alienItems);
    expect(second.result.current.items).toEqual(alienItems);
  } finally {
    firstResponse.release();
    retryResponse.release();
  }
});

it("keeps the related answer on returning to a text another field already recovered", async () => {
  let alienReads = 0;
  const texts = watchRequests((text) => {
    if (text === "ali") return HttpResponse.json([ali]);
    return ++alienReads === 1 ? refuse(429) : HttpResponse.json([alien]);
  });
  const wrapper = appQueryClient();
  const first = field("alien", wrapper);
  await advance(300);
  await waitForSearch(first);
  expect(first.result.current.isLimited).toBe(true);
  expect(first.result.current.items).toEqual([]);
  first.type("ali");
  await advance(300);
  await waitForSearch(first);
  expect(first.result.current.items).toEqual(aliItems);

  const second = field("alien", wrapper);
  await advance(300);
  await waitForSearch(second);
  expect(second.result.current.items).toEqual(alienItems);
  first.type("alien");
  expect.soft(first.result.current.items, "during the pause").toEqual(aliItems);
  await advance(300);
  await waitForSearch(first);
  expect(first.result.current.items).toEqual(alienItems);
  expect(second.result.current.items).toEqual(alienItems);
  expect(texts).toEqual(["alien", "ali", "alien"]);
});

it.each([
  { when: "before", retryStarted: false },
  { when: "during", retryStarted: true },
])(
  "hides a failed text on reopening $when a retry",
  async ({ retryStarted }) => {
    const wrapper = appQueryClient();
    const held = gate();
    let alienReads = 0;
    const texts = watchRequests(async (text) => {
      if (text === "ali") return HttpResponse.json([ali]);
      if (++alienReads === 1) return refuse(429);
      await held.wait;
      return HttpResponse.json([alien]);
    });
    const picker = field("ali", wrapper);
    try {
      await advance(300);
      await waitForSearch(picker);
      expect(picker.result.current.items).toEqual(aliItems);
      picker.type("alien");
      await advance(300);
      await waitForSearch(picker);
      expect(picker.result.current.isLimited).toBe(true);
      expect(picker.result.current.items).toEqual([]);

      const peer = field("", wrapper);
      if (retryStarted) {
        peer.type("alien");
        await advance(300);
        await waitForRequests(texts, ["ali", "alien", "alien"]);
        expect(peer.result.current.items).toEqual([]);
        expect(peer.result.current.isSearching).toBe(true);
      }
      picker.unmount();
      const reopened = field("ali", wrapper);
      await advance(300);
      await waitForSearch(reopened);
      expect(reopened.result.current.items).toEqual(aliItems);
      reopened.type("alien");
      expect
        .soft(
          reopened.result.current.items,
          "after reopening, during the pause",
        )
        .toEqual([]);
      await advance(300);
      await waitForRequests(texts, ["ali", "alien", "alien"]);
      expect(reopened.result.current.isSearching).toBe(true);
      expect
        .soft(
          reopened.result.current.items,
          "after reopening, during the retry",
        )
        .toEqual([]);

      held.release();
      await waitForSearch(reopened);
      expect(reopened.result.current.items).toEqual(alienItems);
      if (retryStarted) {
        await waitForSearch(peer);
        expect(peer.result.current.items).toEqual(alienItems);
      }
      reopened.unmount();
      const recovered = field("alien", wrapper);
      await advance(300);
      await waitForSearch(recovered);
      expect(recovered.result.current.items).toEqual(alienItems);
      expect(texts).toEqual(["ali", "alien", "alien"]);
    } finally {
      held.release();
    }
  },
);

it("keeps a field's own films until its pause ends after a peer recovers", async () => {
  const held = gate();
  let alienReads = 0;
  const texts = watchRequests(async (text) => {
    if (text === "ali") return HttpResponse.json([ali]);
    if (++alienReads === 1) return refuse(429);
    await held.wait;
    return HttpResponse.json([alien]);
  });
  const wrapper = appQueryClient();
  const first = field("alien", wrapper);
  try {
    await advance(300);
    await waitForSearch(first);
    expect(first.result.current.isLimited).toBe(true);
    expect(first.result.current.items).toEqual([]);

    const second = field("ali", wrapper);
    await advance(300);
    await waitForSearch(second);
    expect(second.result.current.items).toEqual(aliItems);
    first.type("alient");
    first.type("alien");
    await advance(300);
    await waitForRequests(texts, ["alien", "ali", "alien"]);
    const editedAt = Date.now();
    second.type("alien");
    expect
      .soft(second.result.current.items, "during a peer's retry")
      .toEqual([]);
    expect(first.result.current.items).toEqual([]);

    held.release();
    await waitForSearch(first);
    expect(first.result.current.items).toEqual(alienItems);
    await advance(editedAt + 299 - Date.now());
    expect(second.result.current.isSearching).toBe(true);
    expect
      .soft(
        second.result.current.items,
        "when the peer recovers during the pause",
      )
      .toEqual(aliItems);
    await advance(1);
    await waitForSearch(second);
    expect(second.result.current.items).toEqual(alienItems);
    expect(texts).toEqual(["alien", "ali", "alien"]);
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
