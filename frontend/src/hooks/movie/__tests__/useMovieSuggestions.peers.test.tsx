import { HttpResponse } from "msw/http";
import { expect, it } from "vitest";
import { gate } from "@tests/helpers/web-locks";
import {
  advance,
  ali,
  aliItems,
  alien,
  alienItems,
  appQueryClient,
  field,
  fieldWithStaleAlienAnswer,
  refuse,
  setupSuggestionTests,
  waitForRequests,
  waitForSearch,
  watchRequests,
} from "./useMovieSuggestions.helpers";

setupSuggestionTests();

const revisedAlien = { ...alien, year: 1980 };
const revisedAlienItems = [{ ...alienItems[0], year: "1980" }];

it("keeps the peer's newer films through a related edit, a quick return, and the next read", async () => {
  const peerAnswer = gate();
  const nextAnswer = gate();
  const texts = watchRequests(async (text) => {
    if (texts.length === 1) return HttpResponse.json([alien]);
    if (text === "alien") {
      await peerAnswer.wait;
      return HttpResponse.json([revisedAlien]);
    }
    await nextAnswer.wait;
    return HttpResponse.json([ali]);
  });
  const wrapper = appQueryClient();
  try {
    const visitor = await fieldWithStaleAlienAnswer(wrapper);
    const peer = field("alien", wrapper);
    await advance(300);
    await waitForRequests(texts, ["alien", "alien"]);

    visitor.type("aliens");
    const editedAt = Date.now();
    expect(visitor.result.current.items).toEqual(alienItems);
    peerAnswer.release();
    await waitForSearch(peer);
    expect(peer.result.current.items).toEqual(revisedAlienItems);
    await advance(editedAt + 299 - Date.now());
    expect(visitor.result.current.isSearching).toBe(true);
    expect(visitor.result.current.items).toEqual(revisedAlienItems);

    visitor.type("alien");
    await advance(299);
    expect(visitor.result.current.isSearching).toBe(true);
    expect(visitor.result.current.items).toEqual(revisedAlienItems);
    expect(texts).toEqual(["alien", "alien"]);

    visitor.type("ali");
    expect(visitor.result.current.items).toEqual(revisedAlienItems);
    await advance(300);
    await waitForRequests(texts, ["alien", "alien", "ali"]);
    expect(visitor.result.current.items).toEqual(revisedAlienItems);
    nextAnswer.release();
    await waitForSearch(visitor);
    expect(visitor.result.current.items).toEqual(aliItems);
  } finally {
    peerAnswer.release();
    nextAnswer.release();
  }
});

it("updates a settled field when a peer refetches its text after five minutes", async () => {
  const held = gate();
  const texts = watchRequests(async () => {
    if (texts.length === 1) return HttpResponse.json([alien]);
    await held.wait;
    return HttpResponse.json([revisedAlien]);
  });
  const wrapper = appQueryClient();
  try {
    const visitor = await fieldWithStaleAlienAnswer(wrapper);
    const peer = field("alien", wrapper);
    await advance(299);
    expect(texts).toEqual(["alien"]);
    expect(visitor.result.current.isSearching).toBe(false);
    await advance(1);
    await waitForRequests(texts, ["alien", "alien"]);
    expect(visitor.result.current.items).toEqual(alienItems);
    expect(visitor.result.current.isSearching).toBe(true);

    held.release();
    await waitForSearch(peer);
    expect(peer.result.current.items).toEqual(revisedAlienItems);
    await waitForSearch(visitor);
    expect(visitor.result.current.items).toEqual(revisedAlienItems);
    expect(texts).toEqual(["alien", "alien"]);
  } finally {
    held.release();
  }
});

it("reports a peer's limit on a quick return to the followed text before the pause ends", async () => {
  const held = gate();
  const texts = watchRequests(async () => {
    if (texts.length === 1) return HttpResponse.json([alien]);
    await held.wait;
    return refuse(429);
  });
  const wrapper = appQueryClient();
  try {
    const visitor = await fieldWithStaleAlienAnswer(wrapper);
    const peer = field("alien", wrapper);
    await advance(300);
    await waitForRequests(texts, ["alien", "alien"]);
    visitor.type("aliens");
    await advance(100);
    visitor.type("alien");
    const returnedAt = Date.now();
    expect(visitor.result.current.items).toEqual(alienItems);
    expect(visitor.result.current.isError).toBe(false);
    expect(visitor.result.current.isLimited).toBe(false);

    held.release();
    await waitForSearch(peer);
    expect(peer.result.current.isLimited).toBe(true);
    await advance(returnedAt + 299 - Date.now());
    expect(visitor.result.current).toEqual({
      items: [],
      isSearching: true,
      isError: true,
      isLimited: true,
    });
    expect(texts).toEqual(["alien", "alien"]);
  } finally {
    held.release();
  }
});

it("reports a peer's failed refetch to a settled field and clears its films", async () => {
  const held = gate();
  const texts = watchRequests(async () => {
    if (texts.length === 1) return HttpResponse.json([alien]);
    await held.wait;
    return refuse(429);
  });
  const wrapper = appQueryClient();
  try {
    const visitor = await fieldWithStaleAlienAnswer(wrapper);
    const peer = field("alien", wrapper);
    await advance(300);
    await waitForRequests(texts, ["alien", "alien"]);
    expect(visitor.result.current.items).toEqual(alienItems);
    expect(visitor.result.current.isSearching).toBe(true);
    expect(visitor.result.current.isError).toBe(false);
    expect(visitor.result.current.isLimited).toBe(false);

    held.release();
    await waitForSearch(peer);
    expect(peer.result.current.isLimited).toBe(true);
    await waitForSearch(visitor);
    expect(visitor.result.current).toEqual({
      items: [],
      isSearching: false,
      isError: true,
      isLimited: true,
    });
    expect(texts).toEqual(["alien", "alien"]);
  } finally {
    held.release();
  }
});

it("hides films as soon as the typed text fails and leaves the flags off during the pause", async () => {
  const held = gate();
  const texts = watchRequests(async (text) => {
    if (texts.length === 1) return HttpResponse.json([ali]);
    if (text === "alien") await held.wait;
    return refuse(429);
  });
  const wrapper = appQueryClient();
  const visitor = field("ali", wrapper);
  try {
    await advance(300);
    await waitForSearch(visitor);
    expect(visitor.result.current.items).toEqual(aliItems);
    await advance(5 * 60 * 1000 + 1);
    const peer = field("ali", wrapper);
    await advance(300);
    await waitForSearch(peer);
    await waitForSearch(visitor);
    expect(visitor.result.current.isLimited).toBe(true);

    peer.type("alien");
    await advance(300);
    await waitForRequests(texts, ["ali", "ali", "alien"]);
    visitor.type("alien");
    const editedAt = Date.now();
    expect
      .soft(visitor.result.current.items, "before the typed text fails")
      .toEqual(aliItems);
    held.release();
    await waitForSearch(peer);
    expect(peer.result.current.isLimited).toBe(true);
    expect(visitor.result.current).toEqual({
      items: [],
      isSearching: true,
      isError: false,
      isLimited: false,
    });
    await advance(editedAt + 299 - Date.now());
    expect(texts).toEqual(["ali", "ali", "alien"]);
  } finally {
    held.release();
  }
});

it("keeps a peer's failed text empty while the field retries it", async () => {
  const held = gate();
  const texts = watchRequests(async () => {
    if (texts.length === 1) return HttpResponse.json([alien]);
    if (texts.length === 2) return refuse(429);
    await held.wait;
    return HttpResponse.json([revisedAlien]);
  });
  const wrapper = appQueryClient();
  try {
    const visitor = await fieldWithStaleAlienAnswer(wrapper);
    visitor.type("");
    await advance(300);

    const peer = field("alien", wrapper);
    await advance(300);
    await waitForSearch(peer);
    expect(peer.result.current.isLimited).toBe(true);
    expect(texts).toEqual(["alien", "alien"]);
    peer.unmount();

    visitor.type("alien");
    await advance(299);
    expect(visitor.result.current.items).toEqual([]);
    expect(texts).toEqual(["alien", "alien"]);
    await advance(1);
    await waitForRequests(texts, ["alien", "alien", "alien"]);
    expect(visitor.result.current.isSearching).toBe(true);
    expect(visitor.result.current.items).toEqual([]);

    held.release();
    await waitForSearch(visitor);
    expect(visitor.result.current.items).toEqual(revisedAlienItems);
  } finally {
    held.release();
  }
});

it("keeps both fields searching with no films while another read of a failed text is pending", async () => {
  const held = gate();
  let alienReads = 0;
  const texts = watchRequests(async (text) => {
    if (text === "ali") return HttpResponse.json([ali]);
    if (++alienReads === 1) return refuse(429);
    await held.wait;
    return HttpResponse.json([alien]);
  });
  const wrapper = appQueryClient();
  const first = field("ali", wrapper);
  try {
    await advance(300);
    await waitForSearch(first);
    expect(first.result.current.items).toEqual(aliItems);
    first.type("alien");
    await advance(300);
    await waitForSearch(first);
    expect(first.result.current.isLimited).toBe(true);
    expect(first.result.current.items).toEqual([]);

    const second = field("alien", wrapper);
    await advance(300);
    await waitForRequests(texts, ["ali", "alien", "alien"]);
    for (const view of [first, second]) {
      expect(view.result.current.isSearching).toBe(true);
      expect(view.result.current.items).toEqual([]);
    }

    held.release();
    await waitForSearch(first);
    await waitForSearch(second);
    for (const view of [first, second]) {
      expect(view.result.current.items).toEqual(alienItems);
      expect(view.result.current.isError).toBe(false);
    }
  } finally {
    held.release();
  }
});

it.each([
  { when: "just before", offset: -1000, kept: [] },
  { when: "just after", offset: 1000, kept: alienItems },
])(
  "revisits a failed text $when thirty minutes after its last use",
  async ({ offset, kept }) => {
    const held = gate();
    const texts = watchRequests(async () => {
      if (texts.length === 1) return HttpResponse.json([alien]);
      if (texts.length === 2) return refuse(429);
      await held.wait;
      return HttpResponse.json([revisedAlien]);
    });
    try {
      const visitor = await fieldWithStaleAlienAnswer(appQueryClient());
      visitor.type("");
      await advance(300);
      visitor.type("alien");
      await advance(300);
      await waitForSearch(visitor);
      expect(visitor.result.current.isLimited).toBe(true);
      expect(visitor.result.current.items).toEqual([]);
      // Staying on the failed text puts its last use well after the failure.
      await advance(60 * 1000);
      visitor.type("");
      await advance(300);
      await advance(30 * 60 * 1000 + offset);

      visitor.type("alien");
      await advance(299);
      expect(texts).toEqual(["alien", "alien"]);
      expect
        .soft(visitor.result.current.items, "during the pause")
        .toEqual(kept);
      await advance(1);
      await waitForRequests(texts, ["alien", "alien", "alien"]);
      expect(visitor.result.current.isSearching).toBe(true);
      expect
        .soft(visitor.result.current.items, "while the response is held")
        .toEqual(kept);

      held.release();
      await waitForSearch(visitor);
      expect(visitor.result.current.items).toEqual(revisedAlienItems);
    } finally {
      held.release();
    }
  },
);
