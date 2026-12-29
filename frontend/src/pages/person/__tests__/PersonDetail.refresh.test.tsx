import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { apiBaseUrl } from "@/config/baseUrls";
import { personDetailQuery } from "@/lib/queries";
import PersonDetail from "@/pages/person/PersonDetail";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import { act, screen } from "@tests/helpers/test-renderer";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { gate } from "@tests/helpers/web-locks";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const peopleUrl = `${apiBaseUrl}/people/${person.id}`;

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});

it("keeps the cached person when renewal, rather than the person read, returns 404", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  onTestFinished(() => client.clear());
  const query = personDetailQuery(person.id);
  let personReads = 0;
  server.use(
    http.get(peopleUrl, () => {
      personReads++;
      return HttpResponse.json(person);
    }),
    http.post(`${apiBaseUrl}/auth/refresh`, () =>
      HttpResponse.json({ detail: "Not found" }, { status: 404 }),
    ),
  );

  await client.fetchQuery(query);
  setAuthTokens(token(1));
  await expect(client.fetchQuery(query)).rejects.toMatchObject({
    response: { status: 404 },
  });

  expect(personReads).toBe(1);
  expect(client.getQueryData(query.queryKey)?.name).toBe(person.name);
});

it.each(["the credit link", "outside the page"])(
  "places focus after a missing person replaces the page, from %s",
  async (place) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = personDetailQuery(person.id);
    const missing = gate();
    onTestFinished(() => {
      missing.release();
      client.clear();
    });
    let reads = 0;
    server.use(
      http.get(peopleUrl, async () => {
        if (++reads === 1) return HttpResponse.json(person);
        if (reads === 2)
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        await missing.wait;
        return HttpResponse.json({ detail: "Not found" }, { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderWithRoute(
      "/person/:id",
      <QueryClientProvider client={client}>
        <AuthContextProvider>
          <PersonDetail />
          <button type="button">Continue</button>
        </AuthContextProvider>
      </QueryClientProvider>,
      { initialRoute: `/person/${person.id}` },
    );

    await screen.findByRole("heading", { name: person.name });
    const credit = screen.getByRole("link", { name: /More on TMDB/ });
    await user.tab();
    await user.tab();
    expect(credit).toHaveFocus();
    await act(() => client.invalidateQueries({ queryKey: query.queryKey }));
    expect(credit).toHaveFocus();
    await user.tab();
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toHaveFocus();
    await user.keyboard("{Enter}");

    const outside = screen.getByRole("button", { name: "Continue" });
    await user.tab({ shift: place === "the credit link" });
    expect(place === "the credit link" ? credit : outside).toHaveFocus();

    await act(() => missing.release());
    expect(
      await screen.findByRole("heading", { name: "Person not found" }),
    ).toBeVisible();
    expect(
      place === "the credit link"
        ? screen.getByRole("link", { name: "Back to Results" })
        : outside,
    ).toHaveFocus();
  },
);
