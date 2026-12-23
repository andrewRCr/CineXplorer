import { it, expect } from "vitest";
import { render as renderWithoutRouter } from "@testing-library/react";
import { screen } from "@tests/helpers/test-renderer";
import { MemoryRouter, Route, Routes } from "react-router";
import { TestProviders } from "@tests/helpers/test-providers";
import { ThemeSelectProvider } from "@/components/core/chakra/theme-provider";
import AppLayout from "@/components/layout/AppLayout";
import { ROUTES } from "@/constants/routes";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";

it.each([
  [ROUTES.HOME, "/", false],
  [ROUTES.MOVIE_DETAIL, "/movie/550", false],
  [ROUTES.PERSON_DETAIL, "/person/710", false],
  ["/other", "/other", true],
])(
  "applies the page container only to ordinary routes: %s at %s",
  (path, address, usesContainer) => {
    clearBrowserAuth();
    authHandlers();
    renderWithoutRouter(
      <ThemeSelectProvider>
        <TestProviders>
          <MemoryRouter initialEntries={[address]}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path={path} element={<h1>Page content</h1>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </TestProviders>
      </ThemeSelectProvider>,
    );
    const page = screen.getByRole("heading", { name: "Page content" });
    // eslint-disable-next-line testing-library/no-node-access
    const pageContainer = page.closest(".chakra-container");
    expect(Boolean(pageContainer)).toBe(usesContainer);
  },
);
