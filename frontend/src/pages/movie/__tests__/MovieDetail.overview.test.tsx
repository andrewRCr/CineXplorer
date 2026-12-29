import userEvent from "@testing-library/user-event";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { act, render, screen, waitFor } from "@testing-library/react";
import { mockViewport } from "@tests/helpers/viewport";
import { createMockMovieDetail } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import { http, HttpResponse } from "msw/http";
import { createMemoryRouter, Link, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl } from "@/config/baseUrls";
import MovieDetail from "@/pages/movie/MovieDetail";

const first = createMockMovieDetail({
  tmdb_id: 550,
  title: "First Film",
  overview: "A mapmaker follows a signal from a lost lighthouse. "
    .repeat(6)
    .trim(),
});
const second = createMockMovieDetail({
  tmdb_id: 551,
  title: "Second Film",
  overview: "A scientist discovers a thriving city under the sea. "
    .repeat(6)
    .trim(),
});
const lineHeight = 24;
let scrollHeight: number;
let notifyResize: () => void;

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  server.use(
    http.get(`${apiBaseUrl}/movies/${first.tmdb_id}`, () =>
      HttpResponse.json(first),
    ),
    http.get(`${apiBaseUrl}/movies/${second.tmdb_id}`, () =>
      HttpResponse.json(second),
    ),
  );
  scrollHeight = 5 * lineHeight;
  notifyResize = () => {};
  const isOverview = (element: Element) =>
    element.tagName === "P" &&
    (element.textContent === first.overview ||
      element.textContent === second.overview);
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    function (this: Element) {
      return isOverview(this) ? scrollHeight : 0;
    },
  );
  const getComputedStyle = window.getComputedStyle;
  vi.stubGlobal("getComputedStyle", (element: Element) => {
    const style = getComputedStyle(element);
    if (isOverview(element)) {
      Object.defineProperty(style, "lineHeight", { value: `${lineHeight}px` });
    }
    return style;
  });
  vi.stubGlobal(
    "ResizeObserver",
    class extends ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        this.observe = (element: Element) => {
          if (isOverview(element)) notifyResize = () => callback([], this);
        };
      }
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function show(initialFilm: typeof first) {
  const router = createMemoryRouter(
    [
      {
        path: "/movie/:id",
        element: (
          <AuthContextProvider>
            <EntryDialogHost>
              <Link to={`/movie/${first.tmdb_id}`}>Open {first.title}</Link>
              <Link to={`/movie/${second.tmdb_id}`}>Open {second.title}</Link>
              <MovieDetail />
            </EntryDialogHost>
          </AuthContextProvider>
        ),
      },
    ],
    { initialEntries: [`/movie/${initialFilm.tmdb_id}`] },
  );
  render(
    <TestProviders>
      <RouterProvider router={router} />
    </TestProviders>,
  );
}

it("cuts the overview again when visiting a different film already read", async () => {
  const user = userEvent.setup();
  show(second);
  await screen.findByRole("heading", { name: second.title, level: 1 });
  await user.click(screen.getByRole("link", { name: `Open ${first.title}` }));
  await screen.findByRole("heading", { name: first.title, level: 1 });

  await user.click(await screen.findByRole("button", { name: "Read more" }));
  expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );

  await user.click(screen.getByRole("link", { name: `Open ${second.title}` }));
  await screen.findByRole("heading", { name: second.title, level: 1 });
  expect(
    await screen.findByRole("button", { name: "Read more" }),
  ).toHaveAttribute("aria-expanded", "false");
});

it.each([800, 390])(
  "keeps an overview opened at %i px open across layouts when it fits in the wide layout",
  async (width) => {
    const { resize } = mockViewport(width, 900);
    show(first);
    const readMore = await screen.findByRole("button", { name: "Read more" });
    await userEvent.setup().click(readMore);

    scrollHeight = 4 * lineHeight;
    resize(1280, 900);
    act(() => notifyResize());
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Show less" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: "Read more" }),
    ).not.toBeInTheDocument();

    scrollHeight = 5 * lineHeight;
    resize(width, 900);
    act(() => notifyResize());
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
);
