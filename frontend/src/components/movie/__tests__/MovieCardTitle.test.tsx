import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { setAuthTokens } from "@/utilities/tokenUtils";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { apiBaseUrl } from "@/config/baseUrls";
import { movieDetailQuery } from "@/lib/queries";
import { queryClient } from "@/lib/queryClient";
import type { MovieListItem } from "@/types/movie";
import MovieCard from "@/components/movie/MovieCard";

const first = createMockMovieListItem({
  tmdb_id: 11,
  title: "First Film",
  user_movie_data: null,
});
const second = createMockMovieListItem({
  tmdb_id: 12,
  title: "Second Film",
  user_movie_data: null,
});

function hoverDevice(hover: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query === "(hover: hover)" && hover,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function Session() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}

function Row({ children }: { children: ReactNode }) {
  return (
    <ul aria-label="Row" style={{ display: "flex", overflowX: "auto" }}>
      {children}
    </ul>
  );
}

function Cards({ movies }: { movies: MovieListItem[] }) {
  return (
    <>
      <Row>
        {movies.map((movie) => (
          <li key={movie.tmdb_id}>
            <MovieCard movie={movie} />
          </li>
        ))}
      </Row>
      <button>Next</button>
    </>
  );
}

// a row card draws only its poster until it takes focus, as the ordered rows do
function WholeOnFocus({ movie }: { movie: MovieListItem }) {
  const [whole, setWhole] = useState(false);
  return (
    <Row>
      <li onFocus={() => setWhole(true)}>
        <MovieCard movie={movie} posterOnly={!whole} />
      </li>
    </Row>
  );
}

function harness(ui: ReactNode) {
  return (
    <AuthContextProvider>
      <EntryDialogHost>
        <Session />
        {ui}
      </EntryDialogHost>
    </AuthContextProvider>
  );
}

let user: ReturnType<typeof userEvent.setup>;
// the cards count a move only away from where the pointer was last seen, in this test or an earlier one, so each hover
// arrives at a new spot and moves on from it, as a real pointer does
let spot = 0;

async function renderCards(ui: ReactNode, { signedIn = false } = {}) {
  if (signedIn) setAuthTokens(token());
  const view = render(harness(ui));
  await waitFor(() =>
    expect(screen.getByLabelText("Session")).toHaveTextContent(
      signedIn ? "authenticated" : "anonymous",
    ),
  );
  // Testing Library detects fake clocks through the Jest timer API
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const setup = userEvent.setup({
    advanceTimers: vi.advanceTimersByTimeAsync,
  });
  const moveTo = (target: Element) => {
    spot += 2;
    return setup.pointer([
      { target, coords: { x: spot - 1, y: 1000 + spot } },
      { target, coords: { x: spot, y: 1000 + spot } },
    ]);
  };
  user = {
    ...setup,
    hover: moveTo,
    unhover: (element: Element) => moveTo(element.ownerDocument.body),
  };
  return {
    ...view,
    rerender: (next: ReactNode) => view.rerender(harness(next)),
  };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function poster(title: string) {
  const [link] = screen.getAllByRole("link", { name: title });
  if (!link) throw new Error(`No poster link for ${title}`);
  return link;
}

// jsdom never ends a tooltip's fade-out, so a closed one stays drawn: only one whose state is open shows
function shownTooltips(name?: string) {
  return screen
    .queryAllByRole("tooltip", name === undefined ? {} : { name })
    .filter((tooltip) => tooltip.dataset.state === "open");
}

function titleOf(title: string) {
  return shownTooltips(title)[0] ?? null;
}

function controlOf(title: string, name: string) {
  return within(screen.getByRole("article", { name: title })).getByRole(
    "button",
    { name },
  );
}

async function tabTo(element: HTMLElement) {
  for (let step = 0; step < 12 && document.activeElement !== element; step++)
    await user.tab();
  expect(element).toHaveFocus();
}

// hover a poster from cold and let the first wait run out
async function openByPointer(title: string) {
  await user.hover(poster(title));
  await wait(1500);
  expect(titleOf(title)).toBeVisible();
}

const detailPath = `${apiBaseUrl}/movies/:id`;
const refuseDetail = () =>
  HttpResponse.json({ detail: "Read refused." }, { status: 429 });

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  hoverDevice(true);
  server.use(http.get(detailPath, refuseDetail));
});

afterEach(async () => {
  // take the pointer off the cards and let their shared timing go cold before the next test
  if (vi.isFakeTimers()) {
    await user.pointer({ target: document.body });
    await wait(2000);
  }
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the title's timing", () => {
  it("opens the first title after 1.5 seconds at rest on a poster, not before", async () => {
    await renderCards(<Cards movies={[first]} />);
    await user.hover(poster(first.title));
    await wait(1499);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    await wait(1);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("opens the next poster's title at once", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await openByPointer(first.title);
    await user.hover(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
  });

  it("opens a title at once after a card control's name has shown", async () => {
    await renderCards(<Cards movies={[first, second]} />, { signedIn: true });
    await user.hover(controlOf(first.title, "Watched"));
    await wait(400);
    expect(titleOf("Watched")).toBeVisible();
    await user.unhover(controlOf(first.title, "Watched"));
    await wait(500);
    expect(shownTooltips()).toEqual([]);
    await user.hover(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
  });

  it("opens the next title at once half a second after the pointer left the cards", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await openByPointer(first.title);
    await user.unhover(poster(first.title));
    await wait(500);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    await user.hover(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
  });

  it("waits again once the pointer has been off the cards for a second", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await openByPointer(first.title);
    await user.unhover(poster(first.title));
    await wait(1000);
    await user.hover(poster(second.title));
    await wait(1499);
    expect(titleOf(second.title)).not.toBeInTheDocument();
    await wait(1);
    expect(titleOf(second.title)).toBeVisible();
  });

  it("waits again once the pointer has rested a second on a title that Escape closed", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await openByPointer(first.title);
    const title = titleOf(first.title);
    if (!title) throw new Error("The title must be open");
    await user.hover(title);
    await user.keyboard("{Escape}");
    // a browser takes the closed title from under the pointer without telling it, so the pointer stays put here
    await wait(1000);
    await user.hover(poster(second.title));
    await wait(1499);
    expect(titleOf(second.title)).not.toBeInTheDocument();
    await wait(1);
    expect(titleOf(second.title)).toBeVisible();
  });

  it("counts a hovered card that is removed as the pointer leaving it", async () => {
    const view = await renderCards(<Cards movies={[first, second]} />);
    await openByPointer(first.title);
    view.rerender(<Cards movies={[second]} />);
    await wait(1000);
    await user.hover(poster(second.title));
    await wait(1499);
    expect(titleOf(second.title)).not.toBeInTheDocument();
    await wait(1);
    expect(titleOf(second.title)).toBeVisible();
  });
});

describe("keyboard and touch", () => {
  it("opens the title at once on keyboard focus", async () => {
    await renderCards(<Cards movies={[first]} />);
    await tabTo(poster(first.title));
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("ends a hover's wait on another poster once keyboard focus opens a title, until the pointer moves again", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await user.hover(poster(second.title));
    await wait(150);
    await tabTo(poster(first.title));
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
    await wait(1500);
    expect(titleOf(first.title)).toBeVisible();
    expect(titleOf(second.title)).not.toBeInTheDocument();
    await user.hover(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
  });

  it("ends a control name's wait on another card once keyboard focus opens a title", async () => {
    await renderCards(<Cards movies={[first, second]} />, { signedIn: true });
    await user.hover(controlOf(second.title, "Watched"));
    await wait(100);
    await tabTo(poster(first.title));
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
    await wait(500);
    expect(titleOf(first.title)).toBeVisible();
    expect(titleOf("Watched")).not.toBeInTheDocument();
  });

  it("keeps a pointer-opened title through a keyboard handoff until Escape", async () => {
    await renderCards(<Cards movies={[first]} />);
    const link = poster(first.title);
    await openByPointer(first.title);
    await user.unhover(link);
    await wait(50);
    await user.tab();
    expect(link).toHaveFocus();
    expect(titleOf(first.title)).toBeVisible();
    await wait(400);
    expect(titleOf(first.title)).toBeVisible();
    fireEvent.scroll(document);
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
    await user.keyboard("{Escape}");
    await wait(0);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    expect(link).toHaveFocus();
  });

  it("closes a title taken over by keyboard focus once focus moves on", async () => {
    await renderCards(<Cards movies={[first]} />);
    const link = poster(first.title);
    await openByPointer(first.title);
    await user.unhover(link);
    await wait(50);
    await user.tab();
    expect(link).toHaveFocus();
    await user.tab();
    expect(link).not.toHaveFocus();
    await wait(400);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("opens the title of a card made whole by the focus that reached its poster", async () => {
    await renderCards(<WholeOnFocus movie={first} />);
    const link = poster(first.title);
    await tabTo(link);
    await wait(0);
    expect(poster(first.title)).toBe(link);
    expect(link).toHaveFocus();
    expect(titleOf(first.title)).toBeVisible();
  });

  it("never opens the title on a touch", async () => {
    hoverDevice(false);
    await renderCards(<Cards movies={[first]} />);
    // a tap focuses the poster's link and opens the film
    await user.pointer([
      { keys: "[TouchA>]", target: poster(first.title) },
      { pointerName: "TouchA", target: poster(first.title) },
      { keys: "[/TouchA]", target: poster(first.title) },
    ]);
    expect(poster(first.title)).toHaveFocus();
    await wait(2000);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("leaves another tooltip alone while the pointer is on a poster-only card, then waits once the card is whole", async () => {
    const view = await renderCards(
      <>
        <MovieCard movie={first} />
        <MovieCard movie={second} posterOnly />
      </>,
      { signedIn: true },
    );
    await user.hover(controlOf(first.title, "Watched"));
    await wait(400);
    await user.hover(poster(second.title));
    expect(titleOf("Watched")).toBeVisible();
    expect(titleOf(second.title)).not.toBeInTheDocument();
    await wait(1500);
    expect(titleOf(second.title)).not.toBeInTheDocument();
    view.rerender(
      <>
        <MovieCard movie={first} />
        <MovieCard movie={second} />
      </>,
    );
    await wait(1500);
    expect(titleOf(second.title)).not.toBeInTheDocument();
    await user.pointer({
      target: poster(second.title),
      coords: { x: 5, y: 5 },
    });
    await wait(1500);
    expect(titleOf(second.title)).toBeVisible();
  });
});

describe("the open title", () => {
  it("opens above its poster with an arrow, in 12px text", async () => {
    Object.defineProperties(document.documentElement, {
      clientWidth: { configurable: true, value: 1280 },
      clientHeight: { configurable: true, value: 800 },
    });
    await renderCards(<Cards movies={[first]} />);
    poster(first.title).getBoundingClientRect = () =>
      new DOMRect(200, 400, 160, 240);
    await openByPointer(first.title);
    await wait(0);
    const title = titleOf(first.title);
    expect(title).toHaveAttribute("data-side", "top");
    // eslint-disable-next-line testing-library/no-node-access
    expect(title?.querySelector('[data-part="arrow"]')).not.toBeNull();
    if (!title) throw new Error("The title must be open");
    expect(getComputedStyle(title).fontSize).toBe("12px");
    Reflect.deleteProperty(document.documentElement, "clientWidth");
    Reflect.deleteProperty(document.documentElement, "clientHeight");
  });

  it("stays open while the pointer is on it", async () => {
    await renderCards(<Cards movies={[first]} />);
    await openByPointer(first.title);
    const title = titleOf(first.title);
    if (!title) throw new Error("The title must be open");
    await user.hover(title);
    await wait(500);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("closes as focus leaves the poster with the pointer elsewhere", async () => {
    await renderCards(<Cards movies={[first]} />);
    await tabTo(poster(first.title));
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
    await tabTo(screen.getByRole("button", { name: "Next" }));
    await wait(0);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("stays open as focus leaves for something with no tooltip while the pointer is on it, until Escape", async () => {
    await renderCards(<Cards movies={[first]} />);
    await tabTo(poster(first.title));
    await wait(0);
    const title = titleOf(first.title);
    if (!title) throw new Error("The title must be open");
    await user.hover(title);
    await tabTo(screen.getByRole("button", { name: "Next" }));
    await wait(500);
    expect(titleOf(first.title)).toBeVisible();
    await user.keyboard("{Escape}");
    await wait(0);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    await renderCards(<Cards movies={[first]} />);
    await openByPointer(first.title);
    await user.keyboard("{Escape}");
    await wait(0);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("finishes closing a title that is already closing when Escape is pressed", async () => {
    await renderCards(<Cards movies={[first]} />);
    await openByPointer(first.title);
    await user.unhover(poster(first.title));
    await wait(50);
    await user.keyboard("{Escape}");
    await wait(200);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("closes on a press on the poster", async () => {
    await renderCards(<Cards movies={[first]} />);
    await openByPointer(first.title);
    await user.pointer({ keys: "[MouseLeft>]", target: poster(first.title) });
    await wait(0);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it.each(["MouseLeft", "MouseRight"])(
    "opens no title while %s is held, until the pointer moves after its release",
    async (button) => {
      await renderCards(<Cards movies={[first, second]} />);
      await openByPointer(first.title);
      await user.hover(poster(first.title));
      await user.keyboard("{Escape}");
      await user.pointer({ keys: `[${button}>]`, target: poster(first.title) });
      await user.hover(poster(first.title));
      await user.hover(poster(second.title));
      await wait(2000);
      expect(shownTooltips()).toEqual([]);
      await user.pointer({
        keys: `[/${button}]`,
        target: poster(second.title),
      });
      await wait(2000);
      expect(shownTooltips()).toEqual([]);
      await user.hover(poster(second.title));
      await wait(1500);
      expect(titleOf(second.title)).toBeVisible();
    },
  );

  it("drops a first wait when a mouse button goes down", async () => {
    await renderCards(<Cards movies={[first]} />);
    await user.hover(poster(first.title));
    await wait(100);
    await user.pointer({ keys: "[MouseRight>]", target: poster(first.title) });
    await wait(2000);
    expect(shownTooltips()).toEqual([]);
  });

  it("gives way to a control's name over the poster", async () => {
    await renderCards(<Cards movies={[first]} />, { signedIn: true });
    await openByPointer(first.title);
    await user.hover(controlOf(first.title, "Watched"));
    await wait(0);
    expect(titleOf("Watched")).toBeVisible();
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("gives way to a newer title even with the pointer on it", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await tabTo(poster(first.title));
    await wait(0);
    const title = titleOf(first.title);
    if (!title) throw new Error("The title must be open");
    await user.hover(title);
    await tabTo(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });

  it("gives way to a newer control name even with the pointer on it", async () => {
    await renderCards(<Cards movies={[first]} />, { signedIn: true });
    await tabTo(poster(first.title));
    await wait(0);
    const title = titleOf(first.title);
    if (!title) throw new Error("The title must be open");
    await user.hover(title);
    await tabTo(controlOf(first.title, `Add ${first.title} to Next Up`));
    await wait(0);
    expect(titleOf("Add to Next Up")).toBeVisible();
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });
});

describe("scrolling", () => {
  const scrolls = [
    ["the page", () => document],
    ["the row", () => screen.getByRole("list", { name: "Row" })],
  ] as const;

  it.each(scrolls)(
    "keeps a title opened by keyboard focus open through a scroll of %s",
    async (_, target) => {
      await renderCards(<Cards movies={[first]} />);
      await tabTo(poster(first.title));
      await wait(0);
      fireEvent.scroll(target());
      await wait(500);
      expect(titleOf(first.title)).toBeVisible();
    },
  );

  it.each(scrolls)(
    "closes a title opened by the pointer on a scroll of %s",
    async (_, target) => {
      await renderCards(<Cards movies={[first]} />);
      await openByPointer(first.title);
      fireEvent.scroll(target());
      await wait(200);
      expect(titleOf(first.title)).not.toBeInTheDocument();
    },
  );

  it.each(scrolls)(
    "cancels a title waiting to open on a scroll of %s",
    async (_, target) => {
      await renderCards(<Cards movies={[first]} />);
      await user.hover(poster(first.title));
      await wait(500);
      fireEvent.scroll(target());
      await wait(2000);
      expect(titleOf(first.title)).not.toBeInTheDocument();
    },
  );

  it("opens a cancelled title at once on a movement while a tooltip that opened before its wait ended shows", async () => {
    await renderCards(<Cards movies={[second, first]} />);
    await user.hover(poster(first.title));
    await wait(500);
    fireEvent.scroll(document);
    await tabTo(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
    await user.pointer({ target: poster(first.title), coords: { x: 6, y: 6 } });
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("waits again from the pointer's next movement once the library's own request was refused", async () => {
    await renderCards(<Cards movies={[first]} />);
    await user.hover(poster(first.title));
    await wait(500);
    fireEvent.scroll(document);
    await wait(1500);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    await user.pointer({ target: poster(first.title), coords: { x: 6, y: 6 } });
    await wait(1499);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    await wait(1);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("waits again from a movement made before the cancelled wait would have ended", async () => {
    await renderCards(<Cards movies={[first]} />);
    await user.hover(poster(first.title));
    await wait(500);
    fireEvent.scroll(document);
    await user.pointer({ target: poster(first.title), coords: { x: 6, y: 6 } });
    await wait(1499);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    await wait(1);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("cancels the new wait on another scroll, and waits again from the next movement", async () => {
    await renderCards(<Cards movies={[first]} />);
    await user.hover(poster(first.title));
    await wait(500);
    fireEvent.scroll(document);
    await user.pointer({ target: poster(first.title), coords: { x: 6, y: 6 } });
    await wait(1000);
    fireEvent.scroll(document);
    await wait(2000);
    expect(titleOf(first.title)).not.toBeInTheDocument();
    await user.pointer({ target: poster(first.title), coords: { x: 8, y: 8 } });
    await wait(1500);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("opens a refused title at once on a movement while another tooltip shows, and leaving and returning still opens it", async () => {
    await renderCards(<Cards movies={[second, first]} />);
    await user.hover(poster(first.title));
    await wait(500);
    fireEvent.scroll(document);
    await wait(1500);
    await tabTo(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
    await user.pointer({ target: poster(first.title), coords: { x: 6, y: 6 } });
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
    await user.unhover(poster(first.title));
    await wait(200);
    await user.hover(poster(first.title));
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
  });

  it("closes on a scroll a title the pointer reopened after a keyboard visit while another tooltip shows", async () => {
    await renderCards(<Cards movies={[first, second]} />);
    await tabTo(poster(first.title));
    await wait(0);
    await tabTo(poster(second.title));
    await wait(0);
    expect(titleOf(second.title)).toBeVisible();
    await user.hover(poster(first.title));
    await wait(0);
    expect(titleOf(first.title)).toBeVisible();
    fireEvent.scroll(document);
    await wait(200);
    expect(titleOf(first.title)).not.toBeInTheDocument();
  });
});

describe("the app's other tooltips", () => {
  it("keep their own size and timing", async () => {
    await renderCards(<Cards movies={[first]} />, { signedIn: true });
    await user.hover(controlOf(first.title, "Watched"));
    await wait(399);
    expect(shownTooltips()).toEqual([]);
    await wait(1);
    const name = titleOf("Watched");
    if (!name) throw new Error("The control's name must show");
    expect(getComputedStyle(name).fontSize).toBe("14px");
    expect(getComputedStyle(name).animationName).toContain("scale-in");
  });
});

describe("early film details", () => {
  function recordReads(held?: ReturnType<typeof gate>) {
    const reads: { film: number; early: string | null }[] = [];
    server.use(
      http.get(detailPath, async ({ params, request }) => {
        const film = Number(params.id);
        reads.push({
          film,
          early: new URL(request.url).searchParams.get("early"),
        });
        if (film === first.tmdb_id) await held?.wait;
        return refuseDetail();
      }),
    );
    return reads;
  }

  const marked = (film: MovieListItem) => ({
    film: film.tmdb_id,
    early: "true",
  });

  const detail = (film: MovieListItem) =>
    queryClient.getQueryState(movieDetailQuery(film.tmdb_id).queryKey);

  async function waitForRefusal(film: MovieListItem) {
    // a refused early read with no page waiting leaves no entry in the cache
    await vi.waitFor(() => expect(detail(film)).toBeUndefined());
  }

  it("asks after 80 ms and once per visit, even when a refused read can be tried on a return", async () => {
    const held = gate();
    const reads = recordReads(held);
    await renderCards(<Cards movies={[first]} />);
    const link = poster(first.title);
    try {
      await user.hover(link);
      await wait(79);
      expect(detail(first)).toBeUndefined();
      expect(reads).toEqual([]);
      await wait(1);
      expect(detail(first)?.fetchStatus).toBe("fetching");
      await vi.waitFor(() => expect(reads).toEqual([marked(first)]));
    } finally {
      held.release();
    }
    await waitForRefusal(first);

    await user.hover(link);
    await wait(80);
    expect(reads).toEqual([marked(first)]);

    await user.unhover(link);
    await user.hover(link);
    await wait(80);
    await vi.waitFor(() =>
      expect(reads).toEqual([marked(first), marked(first)]),
    );
    await waitForRefusal(first);
  });

  it("waits for a pending read and then asks for the poster where the pointer has stayed", async () => {
    const held = gate();
    const reads = recordReads(held);
    await renderCards(<Cards movies={[first, second]} />);
    try {
      await user.hover(poster(first.title));
      await wait(80);
      await vi.waitFor(() => expect(reads).toEqual([marked(first)]));
      await user.hover(poster(second.title));
      await wait(80);
      expect(reads).toEqual([marked(first)]);
    } finally {
      held.release();
    }
    await vi.waitFor(() =>
      expect(reads).toEqual([marked(first), marked(second)]),
    );
    await waitForRefusal(second);
  });

  it("drops a queued poster once the pointer leaves it", async () => {
    const held = gate();
    const reads = recordReads(held);
    await renderCards(<Cards movies={[first, second]} />);
    try {
      await user.hover(poster(first.title));
      await wait(80);
      await vi.waitFor(() => expect(reads).toEqual([marked(first)]));
      await user.hover(poster(second.title));
      await wait(80);
      await user.unhover(poster(second.title));
    } finally {
      held.release();
    }
    await waitForRefusal(first);
    await wait(80);
    expect(reads).toEqual([marked(first)]);

    await user.hover(poster(second.title));
    await wait(80);
    await vi.waitFor(() =>
      expect(reads).toEqual([marked(first), marked(second)]),
    );
    await waitForRefusal(second);
  });

  it.each(["leave", "scroll", "press", "unmount"])(
    "cancels a pending rest on %s",
    async (action) => {
      const reads = recordReads();
      const view = await renderCards(<Cards movies={[first, second]} />);
      const link = poster(first.title);
      await user.hover(link);
      await wait(40);
      switch (action) {
        case "leave":
          await user.unhover(link);
          break;
        case "scroll":
          fireEvent.scroll(screen.getByRole("list", { name: "Row" }));
          await wait(80);
          expect(detail(first)).toBeUndefined();
          expect(reads).toEqual([]);
          // the browser retargets a move at the same coordinates when the page scrolls
          await user.pointer({
            target: poster(second.title),
            coords: { x: spot, y: 1000 + spot },
          });
          break;
        case "press":
          await user.pointer({ keys: "[MouseRight>]", target: link });
          break;
        case "unmount":
          view.rerender(<Cards movies={[second]} />);
          break;
      }
      await wait(80);
      expect(detail(first)).toBeUndefined();
      expect(detail(second)).toBeUndefined();
      expect(reads).toEqual([]);

      if (action === "press")
        await user.pointer({ keys: "[/MouseRight]", target: link });
      await user.hover(poster(second.title));
      await wait(80);
      await vi.waitFor(() => expect(reads).toEqual([marked(second)]));
      await waitForRefusal(second);
    },
  );

  it("asks for a resting pen but skips keyboard focus, touch, controls and text", async () => {
    const reads = recordReads();
    await renderCards(<Cards movies={[first]} />, { signedIn: true });
    const link = poster(first.title);
    await tabTo(link);
    await wait(80);
    expect(reads).toEqual([]);
    await user.tab();
    await user.hover(controlOf(first.title, "Watched"));
    await wait(80);
    expect(reads).toEqual([]);
    await user.hover(
      within(screen.getByRole("article", { name: first.title })).getByText(
        "2024",
      ),
    );
    await wait(80);
    expect(reads).toEqual([]);
    await user.pointer([
      { keys: "[TouchA>]", target: link, coords: { x: 10, y: 10 } },
      { pointerName: "TouchA", target: link, coords: { x: 11, y: 10 } },
    ]);
    await wait(80);
    expect(reads).toEqual([]);

    // userEvent supports touch and mouse but has no pen
    fireEvent.pointerMove(link, {
      pointerType: "pen",
      clientX: 12,
      clientY: 10,
    });
    await wait(80);
    await vi.waitFor(() => expect(reads).toEqual([marked(first)]));
    await waitForRefusal(first);
  });
});
