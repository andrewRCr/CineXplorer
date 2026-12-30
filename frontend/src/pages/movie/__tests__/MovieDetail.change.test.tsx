import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import {
  authHandlers,
  clearBrowserAuth,
  startedDemo,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieDetail,
  createMockUserMovieData,
  mockMovieSave,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { http, HttpResponse } from "msw/http";
import { createMemoryRouter, Link, Outlet, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { movieDetailQuery } from "@/lib/queries";
import MovieDetail from "@/pages/movie/MovieDetail";
import { setAuthTokens } from "@/utilities/tokenUtils";

const firstFilm = createMockMovieDetail({ tmdb_id: 550, title: "Fight Club" });
const secondFilm = createMockMovieDetail({
  tmdb_id: 551,
  title: "Second Film",
});
const scrolledPosition = 1200;

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () => HttpResponse.json(firstFilm)),
    http.get(`${apiBaseUrl}/movies/551`, () => HttpResponse.json(secondFilm)),
  );
  vi.stubGlobal("scrollY", 0);
  vi.mocked(window.scrollTo).mockImplementation(
    (leftOrOptions?: number | ScrollToOptions, top?: number) => {
      Object.assign(window, {
        scrollY:
          (typeof leftOrOptions === "number" ? top : leftOrOptions?.top) ??
          window.scrollY,
      });
    },
  );
});

afterEach(() => {
  vi.mocked(window.scrollTo).mockReset();
  vi.unstubAllGlobals();
});

function RefreshMovieDetail() {
  const client = useQueryClient();
  return (
    <button
      onClick={() =>
        void client.invalidateQueries({
          queryKey: movieDetailQuery(firstFilm.tmdb_id).queryKey,
        })
      }
    >
      Refresh movie
    </button>
  );
}

function Session() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}

function Saves() {
  return <output aria-label="Saves under way">{useIsMutating()}</output>;
}

function show(initialRoute: string) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthContextProvider>
            <EntryDialogHost>
              <Session />
              <Saves />
              <Link to="/movie/550">Open Fight Club</Link>
              <Link to="/movie/551">Open Second Film</Link>
              <Link to="/movie/550?from=search">
                Open Fight Club from search
              </Link>
              <Outlet />
            </EntryDialogHost>
          </AuthContextProvider>
        ),
        children: [
          { path: "/search", element: <h1>Search results</h1> },
          {
            path: "/movie/:id",
            element: (
              <>
                <RefreshMovieDetail />
                <MovieDetail />
              </>
            ),
          },
        ],
      },
    ],
    { initialEntries: [initialRoute] },
  );
  render(
    <TestProviders>
      <RouterProvider router={router} />
    </TestProviders>,
  );
  return router;
}

const filmHeading = (name: string) =>
  screen.findByRole("heading", { name, level: 1 });

it("opens at the top when arriving from another route", async () => {
  const user = userEvent.setup();
  show("/search");
  await filmHeading("Search results");
  Object.assign(window, { scrollY: scrolledPosition });

  await user.click(screen.getByRole("link", { name: "Open Fight Club" }));

  await filmHeading(firstFilm.title);
  expect(window.scrollY).toBe(0);
});

it("opens at the top when the address changes to another film", async () => {
  const user = userEvent.setup();
  show("/movie/550");
  await filmHeading(firstFilm.title);
  Object.assign(window, { scrollY: scrolledPosition });

  await user.click(screen.getByRole("link", { name: "Open Second Film" }));

  await filmHeading(secondFilm.title);
  expect(window.scrollY).toBe(0);
});

it("opens at the top when Back returns to another film", async () => {
  const user = userEvent.setup();
  const router = show("/movie/550");
  await filmHeading(firstFilm.title);
  await user.click(screen.getByRole("link", { name: "Open Second Film" }));
  await filmHeading(secondFilm.title);
  Object.assign(window, { scrollY: scrolledPosition });

  await act(async () => router.navigate(-1));

  await filmHeading(firstFilm.title);
  expect(window.scrollY).toBe(0);
});

it("keeps the scroll position at a second address for the same film", async () => {
  const user = userEvent.setup();
  show("/movie/550");
  await filmHeading(firstFilm.title);
  Object.assign(window, { scrollY: scrolledPosition });

  await user.click(
    screen.getByRole("link", { name: "Open Fight Club from search" }),
  );

  expect(screen.getByRole("link", { name: "Back to Results" })).toHaveAttribute(
    "href",
    "/search",
  );
  expect(window.scrollY).toBe(scrolledPosition);
});

it("keeps the scroll position when the film is read again in place", async () => {
  const user = userEvent.setup();
  show("/movie/550");
  await filmHeading(firstFilm.title);
  Object.assign(window, { scrollY: scrolledPosition });
  const updatedTitle = "Fight Club (updated)";
  server.use(
    http.get(`${apiBaseUrl}/movies/550`, () =>
      HttpResponse.json({ ...firstFilm, title: updatedTitle }),
    ),
  );

  await user.click(screen.getByRole("button", { name: "Refresh movie" }));

  await filmHeading(updatedTitle);
  expect(window.scrollY).toBe(scrolledPosition);
});

it.each([
  { source: "pop-up", opener: "Review or log", dialog: "Review or log" },
  { source: "log", opener: "Edit entry 1, undated", dialog: "Edit entry" },
])(
  "leaves the destination film’s controls unfocused after Back closes the dialog from the $source",
  async ({ source, opener, dialog }) => {
    setAuthTokens(token());
    const entry = {
      id: 8,
      tmdb_id: firstFilm.tmdb_id,
      watched_on: null,
      rating: 7,
      review: "First viewing",
      rewatch: false,
    };
    const record = createMockUserMovieData({
      tmdb_id: firstFilm.tmdb_id,
      user_watched: true,
      user_rating: entry.rating,
      has_entries: true,
    });
    server.use(
      http.get(`${apiBaseUrl}/movies/550`, () =>
        HttpResponse.json({ ...firstFilm, user_movie_data: record }),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
        HttpResponse.json({ record, entries: [entry] }),
      ),
      http.get(`${apiBaseUrl}/user-movie-data/551/entries`, () =>
        HttpResponse.json({ record: null, entries: [] }),
      ),
    );
    const user = userEvent.setup();
    const router = show("/movie/551");
    await filmHeading(secondFilm.title);
    await user.click(screen.getByRole("link", { name: "Open Fight Club" }));
    await filmHeading(firstFilm.title);
    if (source === "pop-up") {
      await user.click(
        await screen.findByRole("button", {
          name: /^(Your film:|Mark, rate or log$)/,
        }),
      );
    }
    await waitFor(() =>
      expect(screen.getByRole("button", { name: opener })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: opener }));
    const openDialog = await screen.findByRole("dialog", { name: dialog });
    await waitFor(() => {
      // eslint-disable-next-line testing-library/no-node-access
      expect(openDialog.contains(document.activeElement)).toBe(true);
    });

    await act(async () => router.navigate(-1));

    await filmHeading(secondFilm.title);
    // the dialog closes with the change of address, then leaves after its exit animation
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: dialog }),
      ).not.toBeInTheDocument(),
    );
    // let the closing dialog finish restoring focus
    await act(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    });
    expect(
      screen.getByRole("button", { name: "Mark, rate or log" }),
    ).not.toHaveFocus();
  },
);

it.each([
  { order: "before", savedFirst: true },
  { order: "after", savedFirst: false },
])(
  "shows a mark made as the demo starts with the demo's own, its save answered $order the film is read again",
  async ({ savedFirst }) => {
    const own = createMockUserMovieData({
      tmdb_id: firstFilm.tmdb_id,
      user_watched: true,
      user_rating: 8,
    });
    const readAgain = "Fight Club (read again)";
    const read = gate();
    const saved = gate();
    onTestFinished(() => {
      read.release();
      saved.release();
    });
    const saves: unknown[] = [];
    server.use(
      http.post(`${apiBaseUrl}/demo/`, () => HttpResponse.json(startedDemo())),
      http.get(`${apiBaseUrl}/movies/550`, async ({ request }) => {
        if (!request.headers.get("Authorization"))
          return HttpResponse.json(firstFilm);
        await read.wait;
        // read before the save reached the server
        return HttpResponse.json({
          ...firstFilm,
          title: readAgain,
          user_movie_data: own,
        });
      }),
      http.get(`${apiBaseUrl}/user-movie-data/550/entries`, () =>
        HttpResponse.json({ record: own, entries: [] }),
      ),
      http.patch(`${apiBaseUrl}/user-movie-data/550`, async ({ request }) => {
        saves.push(await request.json());
        await saved.wait;
        return HttpResponse.json(
          mockMovieSave({ ...own, user_liked: true }, own),
        );
      }),
    );
    const user = userEvent.setup();
    show("/movie/550");
    await filmHeading(firstFilm.title);
    await user.click(
      await screen.findByRole("button", { name: "Mark, rate or log" }),
    );
    const controls = await screen.findByRole("dialog", { name: "Your film" });
    const mark = (name: string) =>
      within(controls).getByRole("button", { name });
    await waitFor(() =>
      expect(screen.getByLabelText("Session")).toHaveTextContent("anonymous"),
    );
    await user.click(mark("Like"));
    await user.click(mark("try the demo"));
    await waitFor(() => expect(mark("Watched")).toHaveFocus());
    expect(mark("Watched")).toHaveAttribute("aria-pressed", "false");

    await user.click(mark("Like"));
    await waitFor(() =>
      expect(saves).toEqual([
        {
          user_liked: true,
          press: true,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      ]),
    );
    const showsBoth = async () => {
      await waitFor(() =>
        expect(mark("Watched")).toHaveAttribute("aria-pressed", "true"),
      );
      expect(mark("Like")).toHaveAttribute("aria-pressed", "true");
      expect(
        within(controls).getByRole("radio", { name: "4 stars" }),
      ).toBeChecked();
    };
    if (savedFirst) {
      saved.release();
      await showsBoth();
    }
    read.release();
    await within(controls).findByText(readAgain);
    await showsBoth();
    saved.release();
    // until the page has taken the answer in, it draws the press itself over the film
    await waitFor(() =>
      expect(screen.getByLabelText("Saves under way")).toHaveTextContent("0"),
    );
    await showsBoth();
  },
);
