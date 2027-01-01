import { expect, it, onTestFinished } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { homeWindowQuery } from "@/lib/queries";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockCatalogueFilm,
  createMockMoviePage,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

it.each([
  { outcome: "loads", succeeds: true, leave: false },
  { outcome: "fails again", succeeds: false, leave: false },
  { outcome: "loads after the visitor tabs away", succeeds: true, leave: true },
])(
  "keeps a place for keyboard focus when a retry $outcome",
  async ({ succeeds, leave }) => {
    const pending = gate();
    onTestFinished(pending.release);
    let reads = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, async () => {
        if (++reads === 1)
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        await pending.wait;
        return succeeds
          ? HttpResponse.json(
              createMockMoviePage([
                createMockCatalogueFilm({ title: "A film" }),
              ]),
            )
          : HttpResponse.json({ detail: "Still unavailable" }, { status: 503 });
      }),
    );
    const user = userEvent.setup();
    render(
      <>
        <PosterRowSection
          title="In theaters"
          query={homeWindowQuery("now-playing")}
        />
        <button type="button">Continue</button>
      </>,
    );
    const retry = await screen.findByRole("button", { name: "Retry" });
    await user.tab();
    expect(retry).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(reads).toBe(2));
    expect(retry).toHaveFocus();
    expect(retry).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Couldn't load these films.")).toBeVisible();
    await user.keyboard("{Enter} ");
    if (leave) {
      await user.tab();
      expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
    }

    pending.release();
    if (!succeeds) {
      await waitFor(() =>
        expect(retry).not.toHaveAttribute("aria-disabled", "true"),
      );
      expect(retry).toHaveFocus();
    } else {
      await waitFor(() => {
        expect(retry).not.toBeInTheDocument();
        expect(
          leave
            ? screen.getByRole("button", { name: "Continue" })
            : screen.getByRole("heading", { name: "In theaters" }),
        ).toHaveFocus();
      });
    }
    expect(reads).toBe(2);
  },
);

it.each(["the film", "outside the section"])(
  "preserves a usable focus target when a retained film is replaced after moving to %s",
  async (place) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const settled = gate();
    onTestFinished(() => {
      settled.release();
      client.clear();
    });
    let reads = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, async () => {
        const read = ++reads;
        if (read === 2)
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        if (read === 3) await settled.wait;
        return HttpResponse.json(
          createMockMoviePage([
            createMockCatalogueFilm({
              tmdb_id: read === 1 ? 601 : 602,
              title: read === 1 ? "Original film" : "Replacement film",
            }),
          ]),
        );
      }),
    );
    const query = homeWindowQuery("now-playing");
    render(
      <QueryClientProvider client={client}>
        <PosterRowSection title="In theaters" query={query} />
        <button type="button">Continue</button>
      </QueryClientProvider>,
    );
    const film = await screen.findByRole("link", { name: "Original film" });
    await act(() => client.invalidateQueries({ queryKey: query.queryKey }));
    const retry = await screen.findByRole("button", { name: "Retry" });
    const user = userEvent.setup();
    await user.click(retry);
    const outside = screen.getByRole("button", { name: "Continue" });
    await user.tab({ shift: place === "the film" });
    expect(place === "the film" ? film : outside).toHaveFocus();

    await act(() => settled.release());
    expect(
      await screen.findByRole("link", { name: "Replacement film" }),
    ).toBeVisible();
    const dest =
      place === "the film"
        ? screen.getByRole("heading", { name: "In theaters" })
        : outside;
    expect(dest).toHaveFocus();
  },
);

it.each(["the film read", "session renewal"])(
  "keeps the loaded film and its focus when %s fails during a refresh",
  async (source) => {
    const query = homeWindowQuery("now-playing");
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    clearBrowserAuth();
    onTestFinished(() => {
      client.clear();
      clearBrowserAuth();
    });
    authHandlers();
    let filmReads = 0;
    let renewals = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, () => {
        filmReads++;
        return HttpResponse.json(
          createMockMoviePage([createMockCatalogueFilm({ title: "A film" })]),
        );
      }),
    );
    render(
      <QueryClientProvider client={client}>
        <PosterRowSection title="In theaters" query={query} />
      </QueryClientProvider>,
    );
    const poster = await screen.findByRole("link", { name: "A film" });
    await userEvent.setup().tab();
    expect(poster).toHaveFocus();

    if (source === "session renewal") {
      setAuthTokens(token(1));
      server.use(
        http.post(`${apiBaseUrl}/auth/refresh`, () => {
          renewals++;
          return HttpResponse.json({ detail: "Unavailable" }, { status: 404 });
        }),
      );
    } else {
      server.use(
        http.get(`${apiBaseUrl}/movies/now-playing`, () => {
          filmReads++;
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        }),
      );
    }
    await act(() => client.invalidateQueries({ queryKey: query.queryKey }));

    expect(await screen.findByRole("button", { name: "Retry" })).toBeVisible();
    expect(renewals).toBe(source === "session renewal" ? 1 : 0);
    expect(filmReads).toBe(source === "session renewal" ? 1 : 2);
    expect(poster).toBeVisible();
    expect(poster).toHaveFocus();
  },
);

it("keeps a retry with cached films busy when offline and on reconnect", async () => {
  const query = homeWindowQuery("now-playing");
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, refetchOnReconnect: false },
    },
  });
  const pending = gate();
  const response = createMockMoviePage([
    createMockCatalogueFilm({ title: "A film" }),
  ]);
  let reads = 0;
  onTestFinished(() => {
    pending.release();
    act(() => onlineManager.setOnline(true));
    client.clear();
  });
  server.use(
    http.get(`${apiBaseUrl}/movies/now-playing`, async () => {
      if (++reads === 2)
        return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
      if (reads > 2) await pending.wait;
      return HttpResponse.json(response);
    }),
  );
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <PosterRowSection title="In theaters" query={query} />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(client.getQueryData(query.queryKey)).toEqual(response),
  );
  await act(() => client.invalidateQueries({ queryKey: query.queryKey }));
  const retry = await screen.findByRole("button", { name: "Retry" });
  act(() => onlineManager.setOnline(false));
  await user.tab();
  expect(screen.getByRole("link", { name: "A film" })).toHaveFocus();
  await user.tab();
  expect(retry).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(retry).toHaveAttribute("aria-disabled", "true"));
  await user.keyboard("{Enter} ");
  expect(retry).toHaveFocus();
  expect(reads).toBe(2);

  act(() => onlineManager.setOnline(true));
  await waitFor(() => expect(reads).toBe(3));
  expect(retry).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("{Enter} ");
  pending.release();
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "In theaters" })).toHaveFocus(),
  );
  expect(reads).toBe(3);
});
