import { afterEach, beforeEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { apiBaseUrl } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import useAuthContext from "@/hooks/auth/useAuthContext";
import MovieCard from "@/components/movie/MovieCard";

// the cards remember where the pointer was last seen for the whole page, so this file holds the one test that needs
// the pointer never to have been seen before

const film = createMockMovieListItem({
  tmdb_id: 11,
  title: "First Film",
  user_movie_data: null,
});

function Session() {
  return <output aria-label="Session">{useAuthContext()?.status}</output>;
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

// jsdom never ends a tooltip's fade-out, so a closed one stays drawn: only one whose state is open shows
const shownTitle = () =>
  screen
    .queryAllByRole("tooltip", { name: film.title })
    .find((tooltip) => tooltip.dataset.state === "open") ?? null;

// what each request for the film's details says about being early
let filmReads: (string | null)[];

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  filmReads = [];
  server.use(
    http.get(`${apiBaseUrl}/movies/${film.tmdb_id}`, ({ request }) => {
      filmReads.push(new URL(request.url).searchParams.get("early"));
      return HttpResponse.json({ detail: "Read refused." }, { status: 429 });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("opens and asks for nothing for a pointer first seen on a poster until it moves away from where it arrived", async () => {
  render(
    <AuthContextProvider>
      <EntryDialogHost>
        <Session />
        <MovieCard movie={film} />
      </EntryDialogHost>
    </AuthContextProvider>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Session")).toHaveTextContent("anonymous"),
  );
  // Testing Library detects fake clocks through the Jest timer API
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync });
  const poster = screen.getByRole("link", { name: film.title });

  // a page drawn under a resting pointer: the browser reports it arriving, and some browsers a move at the same spot
  await user.pointer({ target: poster, coords: { x: 40, y: 60 } });
  await wait(2000);
  expect(shownTitle()).toBeNull();
  expect(filmReads).toEqual([]);

  await user.pointer({ target: poster, coords: { x: 41, y: 60 } });
  await wait(1500);
  expect(shownTitle()).not.toBeNull();
  await vi.waitFor(() => expect(filmReads).toEqual(["true"]));
  await wait(1500);
  expect(filmReads).toEqual(["true"]);
});
