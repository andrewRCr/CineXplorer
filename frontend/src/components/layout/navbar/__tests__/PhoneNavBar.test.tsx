import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { beforeEach, expect, it } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import { GridEmptyState } from "@/components/movie/collection/shared";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { TestProviders } from "@tests/helpers/test-providers";
import {
  authHandlers,
  clearBrowserAuth,
  profile,
  token,
} from "@tests/helpers/auth";
import { waitForFocusWithin } from "@tests/helpers/focus";
import { mockViewport } from "@tests/helpers/viewport";
import { gate } from "@tests/helpers/web-locks";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";
import PhoneNavBar from "../PhoneNavBar";
import {
  compositionSignals,
  holdSuggestions,
  keyDown,
} from "./SearchField.helpers";

function Location() {
  const location = useLocation();
  return (
    <output aria-label="Location">
      {location.pathname}
      {location.search}
    </output>
  );
}
function renderPhone() {
  return render(
    <TestProviders>
      <MemoryRouter>
        <AuthContextProvider>
          <EntryDialogHost>
            <PhoneNavBar />
            <Location />
          </EntryDialogHost>
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
}
beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});

/** the row's links and buttons by name, in order */
const controls = () =>
  [...screen.getAllByRole("link"), ...screen.getAllByRole("button")]
    .sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map(
      (control) => control.getAttribute("aria-label") ?? control.textContent,
    );

it("holds the wordmark, search, Log and the account signed in", async () => {
  setAuthTokens(token());
  renderPhone();
  await screen.findByRole("button", { name: profile.username });
  expect(controls()).toEqual([
    "CineXplorer",
    "Search films",
    "Log a film",
    profile.username,
  ]);
});

it("holds the wordmark, search and Sign in signed out", async () => {
  renderPhone();
  await screen.findByRole("link", { name: "Sign in" });
  expect(controls()).toEqual(["CineXplorer", "Search films", "Sign in"]);
});

it("offers no Log while the sign-in check runs", async () => {
  const held = gate();
  server.use(
    http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
      await held.wait;
      return HttpResponse.json({ status: 401 }, { status: 401 });
    }),
  );
  renderPhone();
  try {
    expect(controls()).toEqual(["CineXplorer", "Search films"]);
  } finally {
    held.release();
  }
  await screen.findByRole("link", { name: "Sign in" });
});

it("opens Log from its button and takes focus back as the dialog closes", async () => {
  setAuthTokens(token());
  const user = userEvent.setup();
  renderPhone();
  const log = await screen.findByRole("button", { name: "Log a film" });
  await user.click(log);
  const dialog = await screen.findByRole("dialog", { name: "Review or log" });
  await waitForFocusWithin(dialog);
  expect(within(dialog).getByRole("combobox", { name: "Film" })).toBeVisible();
  expect(
    within(dialog).getByRole("switch", { name: "Watched on" }),
  ).toBeChecked();
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(log).toHaveFocus());
});

it("replaces the row with a focused search field and excludes its other controls from Tab", async () => {
  const user = userEvent.setup();
  renderPhone();
  await screen.findByRole("link", { name: "Sign in" });
  await user.click(screen.getByRole("button", { name: "Search films" }));
  const input = screen.getByRole("combobox", { name: "Search films" });
  expect(input).toHaveFocus();
  expect(screen.getByRole("button", { name: "Close search" })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Search films" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "CineXplorer" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Sign in" }),
  ).not.toBeInTheDocument();
  await user.type(input, "film");
  await user.tab();
  expect(screen.getByRole("button", { name: "Search" })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("button", { name: "Close search" })).toHaveFocus();
  await user.tab();
  await user.tab();
  expect(input).toHaveFocus();
});

it("gives search and its close button an element each, so neither is drawn with the other's pressed tint", async () => {
  const user = userEvent.setup();
  renderPhone();
  await screen.findByRole("link", { name: "Sign in" });
  const search = screen.getByRole("button", { name: "Search films" });
  await user.click(search);
  expect(search).not.toBeInTheDocument();
  const close = screen.getByRole("button", { name: "Close search" });
  await user.click(close);
  expect(close).not.toBeInTheDocument();
});

it.each(["Escape", "close button"])(
  "returns focus to the search button after %s",
  async (method) => {
    const user = userEvent.setup();
    renderPhone();
    await screen.findByRole("link", { name: "Sign in" });
    await user.click(screen.getByRole("button", { name: "Search films" }));
    const input = screen.getByRole("combobox", { name: "Search films" });
    expect(input).toHaveFocus();
    if (method === "Escape") await user.keyboard("{Escape}");
    else await user.click(screen.getByRole("button", { name: "Close search" }));
    expect(input).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search films" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "CineXplorer" })).toBeVisible();
  },
);

it.each(["Search", "Close search"])(
  "closes with Escape while %s has keyboard focus",
  async (control) => {
    const user = userEvent.setup();
    renderPhone();
    await screen.findByRole("link", { name: "Sign in" });
    await user.click(screen.getByRole("button", { name: "Search films" }));
    await user.type(
      screen.getByRole("combobox", { name: "Search films" }),
      "Alien",
    );
    await user.tab();
    if (control === "Close search") await user.tab();
    expect(screen.getByRole("button", { name: control })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("combobox", { name: "Search films" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search films" })).toHaveFocus();
  },
);

it("submits the query and restores the row on the results page", async () => {
  const user = userEvent.setup();
  renderPhone();
  await user.click(screen.getByRole("button", { name: "Search films" }));
  await user.type(
    screen.getByRole("combobox", { name: "Search films" }),
    "  thriller  {Enter}",
  );
  expect(screen.getByLabelText("Location")).toHaveTextContent(
    "/search?query=thriller",
  );
  const toggle = screen.getByRole("button", { name: "Search films" });
  expect(toggle).toHaveFocus();
  expect(screen.getByRole("link", { name: "CineXplorer" })).toBeVisible();
  await user.click(toggle);
  const reopened = screen.getByRole("combobox", { name: "Search films" });
  expect(reopened).toHaveValue("");
  expect(reopened).toHaveFocus();
});

it("closes an open list on the first Escape and the phone search on the second", async () => {
  server.use(
    http.get(`${apiBaseUrl}/movies/suggestions`, () =>
      HttpResponse.json([
        createMockMovieSuggestion({ title: "Alien", year: 1979 }),
      ]),
    ),
  );
  const user = userEvent.setup();
  renderPhone();
  await user.click(screen.getByRole("button", { name: "Search films" }));
  const input = screen.getByRole("combobox", { name: "Search films" });
  await user.type(input, "al");
  expect(await screen.findByRole("listbox")).toBeVisible();
  await user.keyboard("{Escape}");
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(input).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Search films" })).toHaveFocus();
});

it("leaves composing Escape to the input method on phones", async () => {
  const user = userEvent.setup();
  renderPhone();
  await user.click(screen.getByRole("button", { name: "Search films" }));
  const input = screen.getByRole("combobox", { name: "Search films" });
  for (const signal of compositionSignals) {
    expect(keyDown(input, "Escape", signal).defaultPrevented).toBe(false);
    expect(input).toHaveFocus();
    expect(screen.getByRole("button", { name: "Close search" })).toBeVisible();
    expect(screen.getByLabelText("Location")).toHaveTextContent(/^\/$/);
  }
  await user.keyboard("{Escape}");
  expect(input).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Search films" })).toHaveFocus();
});

it.each([
  ["Alien 1979", "/movie/550?from=search&query=al"],
  ["Search for “al”", "/search?query=al"],
])(
  "closes search on a tap of %s and reopens with an empty field",
  async (row, address) => {
    const held = holdSuggestions(
      "al",
      HttpResponse.json([
        createMockMovieSuggestion({ tmdb_id: 550, title: "Alien", year: 1979 }),
      ]),
    );
    const user = userEvent.setup();
    renderPhone();
    try {
      await user.click(screen.getByRole("button", { name: "Search films" }));
      const input = screen.getByRole("combobox", { name: "Search films" });
      await user.type(input, "al");
      await held.requested;
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      held.release();
      const list = await screen.findByRole("listbox");
      const option = await within(list).findByRole("option", { name: row });
      await user.pointer({ keys: "[TouchA]", target: option });
      expect(screen.getByLabelText("Location").textContent).toBe(address);
      expect(input).not.toBeInTheDocument();
      const toggle = screen.getByRole("button", { name: "Search films" });
      expect(toggle).toHaveFocus();
      await user.click(toggle);
      const reopened = screen.getByRole("combobox", { name: "Search films" });
      expect(reopened).toHaveValue("");
      expect(reopened).toHaveFocus();
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    } finally {
      held.release();
    }
  },
);

it("opens with the words handed to it, each time they are, and empty from its own button", async () => {
  mockViewport(390, 844);
  const user = userEvent.setup();
  render(
    <TestProviders>
      <MemoryRouter>
        <AuthContextProvider>
          <EntryDialogHost>
            <ShellProvider>
              <PhoneNavBar />
              <GridEmptyState searchedFor="alein" />
            </ShellProvider>
          </EntryDialogHost>
        </AuthContextProvider>
      </MemoryRouter>
    </TestProviders>,
  );
  await screen.findByRole("link", { name: "Sign in" });
  const again = screen.getByRole("button", { name: "Search again" });
  const field = () => screen.getByRole("combobox", { name: "Search films" });
  await user.click(again);
  expect(field()).toHaveFocus();
  expect(field()).toHaveValue("alein");

  // a press while search is open puts the words back
  await user.type(field(), "s");
  expect(field()).toHaveValue("aleins");
  await user.click(again);
  expect(field()).toHaveFocus();
  expect(field()).toHaveValue("alein");

  await user.keyboard("{Escape}");
  const toggle = screen.getByRole("button", { name: "Search films" });
  expect(toggle).toHaveFocus();
  await user.click(toggle);
  expect(field()).toHaveFocus();
  expect(field()).toHaveValue("");
});
