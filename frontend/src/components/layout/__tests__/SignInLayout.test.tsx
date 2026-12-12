import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, expect, it, vi } from "vitest";
import App from "@/App";
import { ThemeSelectProvider } from "@/components/core/chakra/theme-provider";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { authHandlers, clearBrowserAuth, profile } from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import {
  createMockMovieSuggestion,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

const canNavigate = vi.hoisted(() => vi.fn(() => false));

vi.mock("react-router", async (importOriginal) => {
  const router = await importOriginal<typeof import("react-router")>();
  return {
    ...router,
    BrowserRouter: ({ children }: { children: React.ReactNode }) => (
      <router.MemoryRouter initialEntries={["/login?next=/browse"]}>
        {children}
      </router.MemoryRouter>
    ),
  };
});

vi.mock("@/hooks/auth/useOAuthFlow", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/hooks/auth/useOAuthFlow")>();
  return {
    useOAuthFlow: (onError?: (error: string) => void) => ({
      ...original.useOAuthFlow(onError),
      canNavigate: canNavigate(),
    }),
  };
});

vi.mock("@/pages/movie/Browse", () => ({
  default: () => <h1>Browse results</h1>,
}));

function TestApp() {
  return (
    <ThemeSelectProvider>
      <TestProviders>
        <App />
      </TestProviders>
    </ThemeSelectProvider>
  );
}

afterEach(clearBrowserAuth);

it("keeps Log open with its draft across the sign-in redirect", async () => {
  clearBrowserAuth();
  authHandlers();
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, () =>
      HttpResponse.json({
        meta: { is_authenticated: true },
        data: { user: profile },
      }),
    ),
    http.get(`${apiBaseUrl}/movies/suggestions`, () =>
      HttpResponse.json([createMockMovieSuggestion({ title: "Test film" })]),
    ),
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json({ record: createMockUserMovieData(), entries: [] }),
    ),
  );
  const user = userEvent.setup();
  const view = render(<TestApp />);

  await screen.findByRole("heading", { name: "Sign in" });
  await user.click(await screen.findByRole("button", { name: "Log" }));
  const dialog = await screen.findByRole("dialog", { name: "Review or log" });
  await user.type(
    within(dialog).getByRole("combobox", { name: "Film" }),
    "test",
  );
  await user.click(
    await within(dialog).findByRole("option", { name: "Test film 2024" }),
  );
  const review = within(dialog).getByRole("textbox", { name: "Review" });
  await waitFor(() => expect(review).toBeEnabled());
  await user.type(review, "A note worth keeping");

  // release the sign-in redirect after Log opens on the still-visible page
  canNavigate.mockReturnValue(true);
  view.rerender(<TestApp />);

  await screen.findByText("Browse results");
  expect(screen.getByRole("dialog", { name: "Review or log" })).toBe(dialog);
  expect(dialog).toHaveAttribute("data-state", "open");
  expect(review).toHaveValue("A note worth keeping");
});
