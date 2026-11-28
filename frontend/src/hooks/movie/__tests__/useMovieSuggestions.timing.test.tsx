import { HttpResponse } from "msw/http";
import { expect, it, vi } from "vitest";
import { gate } from "@tests/helpers/web-locks";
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
  waitForEvent,
  waitForRequests,
  waitForSearch,
  watchRequests,
} from "./useMovieSuggestions.helpers";

setupSuggestionTests();

it.each([
  { age: "just inside", fresh: true },
  { age: "just after", fresh: false },
])(
  "uses the normalized cache key $age the five-minute window",
  async ({ fresh }) => {
    const freshFor = 5 * 60 * 1000;
    const correctedIron = { ...iron, year: 2000 };
    let ironReads = 0;
    const texts = watchRequests((text) =>
      text === "other"
        ? HttpResponse.json([alien])
        : HttpResponse.json([++ironReads === 1 ? iron : correctedIron]),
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
    expect(view.result.current.items).toEqual(
      fresh ? ironItems : [{ ...ironItems[0], year: "2000" }],
    );
    expect(texts).toEqual(
      fresh ? ["the iron", "other"] : ["the iron", "other", "the iron"],
    );
  },
);

it.each([
  { change: "edge spacing", first: " ab", edit: " ab ", query: "ab", at: 300 },
  {
    change: "inner spacing",
    first: " The\tIron",
    edit: " The\u00a0Iron",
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

  view.type(" \u0085A\u001f ");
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

it("waits a fresh 300 ms when the user quickly returns to a limited text", async () => {
  const held = gate();
  const readTimes: number[] = [];
  const texts = watchRequests(async () => {
    readTimes.push(Date.now());
    if (readTimes.length === 1) return refuse(429);
    await held.wait;
    return HttpResponse.json([alien]);
  });
  const view = field("alien", appQueryClient());
  try {
    await advance(300);
    await waitForSearch(view);
    expect(view.result.current.isLimited).toBe(true);
    view.type("alie");
    await advance(100);
    const returnedAt = Date.now();
    view.type("alien");
    await advance(299);
    expect(texts).toEqual(["alien"]);
    expect(view.result.current.isSearching).toBe(true);
    await advance(1);
    await waitForRequests(texts, ["alien", "alien"]);
    expect(readTimes[1]).toBe(returnedAt + 300);
    expect(view.result.current.items).toEqual([]);

    held.release();
    await waitForSearch(view);
    expect(view.result.current.items).toEqual(alienItems);
    expect(view.result.current.isLimited).toBe(false);
  } finally {
    held.release();
  }
});
