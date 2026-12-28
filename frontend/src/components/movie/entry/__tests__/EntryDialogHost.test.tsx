import { useEffect, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { render as rawRender } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw/http";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { apiBaseUrl } from "@/config/baseUrls";
import { toaster } from "@/components/core/chakra/toaster";
import { setAuthTokens } from "@/utilities/tokenUtils";
import { urlNormalization } from "@/utilities/urlNormalization";
import { beginUserChange } from "@/lib/session";
import {
  saveUserMovieData,
  type UserMovieDataPatchSchema,
} from "@/services/userMovieDataService";
import { TestProviders } from "@tests/helpers/test-providers";
import { authHandlers, clearBrowserAuth, token } from "@tests/helpers/auth";
import {
  mockEntryCreate,
  mockEntryEdit,
  mockMovieSave,
  createMockMovieSuggestion,
  createMockUserMovieData,
} from "@tests/mocks/movieData";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";
import userEvent from "@testing-library/user-event";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import { EntryDialogHost } from "@/components/movie/entry/EntryDialogHost";
import { entry, film, freshEntry, Opener } from "./entryDialogFixtures";

it.each([false, true])(
  "opens one titled dialog without navigation; editing: %s",
  async (edit) => {
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener edit={edit} />
      </EntryDialogHost>,
    );
    const location = screen.getByRole("status", { name: "Current location" });
    const original = location.textContent;
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    expect(
      await screen.findByRole("dialog", {
        name: edit ? "Edit entry" : "Review or log",
      }),
    ).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(location.textContent).toBe(original);
  },
);

it.each([false, true])(
  "returns focus to the opener or its fallback; opener gone: %s",
  async (unmount) => {
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener unmount={unmount} />
      </EntryDialogHost>,
    );
    const opener = screen.getByRole("button", { name: "Open entry" });
    const fallback = screen.getByRole("button", { name: "Surviving control" });
    await user.click(opener);
    await screen.findByRole("dialog", { name: "Review or log" });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(unmount ? fallback : opener).toHaveFocus());
  },
);

it("Escape closes and returns focus", async () => {
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  const opener = screen.getByRole("button", { name: "Open entry" });
  await user.click(opener);
  await screen.findByRole("dialog", { name: "Review or log" });
  await user.keyboard("{Escape}");
  await waitFor(() => expect(opener).toHaveFocus());
});

it("prefers an explicit focus target when the opener remains", async () => {
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener preferReturnFocus />
    </EntryDialogHost>,
  );
  const opener = screen.getByRole("button", { name: "Open entry" });
  const target = screen.getByRole("button", { name: "Surviving control" });
  await user.click(opener);
  await screen.findByRole("dialog", { name: "Review or log" });
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(target).toHaveFocus());
  expect(opener).toBeInTheDocument();
});

it("renders outside a host and reports a missing host only when open is called", async () => {
  function Outside() {
    const { open } = useEntryDialog();
    const [error, setError] = useState("");
    return (
      <>
        <button
          onClick={() => {
            try {
              open({ dateOn: true, filmChangeable: true });
            } catch (error) {
              if (error instanceof Error) setError(error.message);
            }
          }}
        >
          Open outside
        </button>
        <output aria-label="Error">{error}</output>
      </>
    );
  }
  const user = userEvent.setup();
  render(<Outside />);
  expect(screen.getByRole("status", { name: "Error" })).toBeEmptyDOMElement();
  await user.click(screen.getByRole("button", { name: "Open outside" }));
  expect(screen.getByRole("status", { name: "Error" })).toHaveTextContent(
    "EntryDialogHost",
  );
});

beforeEach(() => {
  clearBrowserAuth();
  document.cookie = "csrftoken=host-test; path=/";
  act(() => toaster.remove());
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json({ record: createMockUserMovieData(), entries: [] }),
    ),
  );
});
afterEach(() => act(() => toaster.remove()));

it("restores a watchlist press answered in another tab while the log dialog was open", async () => {
  let record = createMockUserMovieData();
  const writes: { method: string; body?: unknown }[] = [];
  const loggedEntry = freshEntry();
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json({ record, entries: [] }),
    ),
    http.patch<never, UserMovieDataPatchSchema>(
      `${apiBaseUrl}/user-movie-data/1`,
      async ({ request }) => {
        const body = await request.json();
        writes.push({ method: "PATCH", body });
        const before = record;
        record = {
          ...record,
          user_watched: body.user_watched ?? record.user_watched,
          user_on_watchlist: body.user_on_watchlist ?? record.user_on_watchlist,
          user_liked: body.user_liked ?? record.user_liked,
        };
        return HttpResponse.json(mockMovieSave(record, before));
      },
    ),
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
      writes.push({ method: "POST" });
      const before = record;
      record = {
        ...record,
        user_watched: true,
        user_on_watchlist: false,
        has_entries: true,
        last_logged_on: loggedEntry.watched_on,
      };
      return HttpResponse.json(
        mockEntryCreate({ entry: loggedEntry, record }, before),
        { status: 201 },
      );
    }),
    http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, () => {
      writes.push({ method: "DELETE" });
      record = { ...record, has_entries: false, last_logged_on: null };
      return HttpResponse.json({ entry: loggedEntry, record });
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  const save = await screen.findByRole("button", { name: "Save" });
  await waitFor(() => expect(save).toBeEnabled());
  const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const press = { user_on_watchlist: true, press: true, time_zone } as const;
  // the other tab's write has no shared query cache with the open dialog
  await saveUserMovieData(1, press);
  await user.click(save);
  const logged = await screen.findByRole("status", { name: "Logged." });
  await user.click(
    await screen.findByRole("button", { name: "Undo, Test film" }),
  );
  await waitFor(() => expect(writes).toHaveLength(4));
  expect(writes).toEqual([
    { method: "PATCH", body: press },
    { method: "POST" },
    { method: "DELETE" },
    {
      method: "PATCH",
      body: {
        user_watched: false,
        user_on_watchlist: true,
        user_liked: false,
        undo: true,
        time_zone,
      },
    },
  ]);
  expect(logged).toHaveTextContent("Off your watchlist.");
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Added to watchlist." }),
    ).toBeVisible(),
  );
});

it.each(["keyboard", "pointer"])(
  "chooses a film inside the dialog by %s without closing it",
  async (input) => {
    let written = false;
    server.use(
      http.get(`${apiBaseUrl}/movies/suggestions`, () =>
        HttpResponse.json([createMockMovieSuggestion({ title: "Test film" })]),
      ),
      http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () => {
        written = true;
        return HttpResponse.json(
          mockEntryCreate({
            entry: freshEntry(),
            record: createMockUserMovieData({
              user_watched: true,
              has_entries: true,
            }),
          }),
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener picker />
      </EntryDialogHost>,
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await user.type(screen.getByRole("combobox", { name: "Film" }), "test");
    const option = await screen.findByRole("option", {
      name: "Test film 2024",
    });
    if (input === "keyboard") await user.keyboard("{ArrowDown}{Enter}");
    else await user.click(option);
    expect(screen.getByRole("dialog", { name: "Review or log" })).toBeVisible();
    expect(screen.getByText("Test film")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(written).toBe(true));
  },
);

it.each(["Cancel", "Close", "Escape"])(
  "%s asks before discarding a changed review and resets on the next opening",
  async (method) => {
    const user = userEvent.setup();
    render(
      <EntryDialogHost>
        <Opener />
      </EntryDialogHost>,
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Review" }),
      "Keep this",
    );
    const close = async () => {
      if (method === "Escape") await user.keyboard("{Escape}");
      else await user.click(screen.getByRole("button", { name: method }));
    };
    await close();
    expect(
      await screen.findByRole("alertdialog", { name: "Discard your review?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
      "Keep this",
    );
    await close();
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Review or log" }),
      ).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue("");
    await close();
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Review or log" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  },
);

it.each([
  { move: -1, destination: "/first" },
  { move: 1, destination: "/third" },
  { move: "/elsewhere", destination: "/elsewhere" },
] as const)(
  "navigation to $destination closes a dirty dialog without saving or asking",
  async ({ move, destination }) => {
    const router = createMemoryRouter(
      [
        {
          path: "*",
          element: (
            <EntryDialogHost>
              <Opener />
            </EntryDialogHost>
          ),
        },
      ],
      { initialEntries: ["/first", "/second", "/third"], initialIndex: 1 },
    );
    const user = userEvent.setup();
    rawRender(
      <TestProviders>
        <RouterProvider router={router} />
      </TestProviders>,
    );
    const location = screen.getByRole("status", { name: "Current location" });
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    await user.type(screen.getByRole("textbox", { name: "Review" }), "Unsaved");
    await act(async () => {
      if (typeof move === "number") await router.navigate(move);
      else await router.navigate(move);
    });
    expect(location).toHaveTextContent(destination);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  },
);

it.each(["ordinary replacement", "stale normalization", "new draft"])(
  "closes the Log dialog for %s after the sign-in redirect",
  async (navigation) => {
    authHandlers();
    setAuthTokens(token());
    const router = createMemoryRouter(
      [
        {
          path: "*",
          element: (
            <AuthContextProvider>
              <EntryDialogHost>
                <Opener />
              </EntryDialogHost>
            </AuthContextProvider>
          ),
        },
      ],
      { initialEntries: ["/login?next=/browse"] },
    );
    const user = userEvent.setup();
    rawRender(
      <TestProviders>
        <RouterProvider router={router} />
      </TestProviders>,
    );

    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await act(() => router.navigate("/browse"));
    expect(screen.getByRole("dialog", { name: "Review or log" })).toBeVisible();
    const marker = urlNormalization(router.state.location.key);
    await act(() => router.navigate("/browse?genre=27", marker));
    expect(screen.getByRole("dialog", { name: "Review or log" })).toBeVisible();

    if (navigation === "new draft") {
      await user.click(screen.getByRole("button", { name: "Cancel" }));
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      await user.click(screen.getByRole("button", { name: "Open entry" }));
    }
    const options =
      navigation === "ordinary replacement"
        ? { replace: true }
        : navigation === "stale normalization"
          ? marker
          : urlNormalization(router.state.location.key);
    await act(() => router.navigate("/browse?genre=28", options));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  },
);

it("a change of user removes an entry Undo before it can send anything", async () => {
  let deletions = 0;
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json(
        mockEntryCreate({
          entry: freshEntry(),
          record: createMockUserMovieData({
            user_watched: true,
            has_entries: true,
          }),
        }),
        { status: 201 },
      ),
    ),
    http.delete(`${apiBaseUrl}/user-movie-data/1/entries/7`, () => {
      deletions++;
      return HttpResponse.json({
        entry: freshEntry(),
        record: createMockUserMovieData(),
      });
    }),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled(),
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  const undo = await screen.findByRole("button", { name: "Undo, Test film" });
  await user.click(screen.getByRole("button", { name: "Change user" }));
  await user.click(undo);
  expect(deletions).toBe(0);
  expect(
    screen.queryByRole("button", { name: /^Undo/ }),
  ).not.toBeInTheDocument();
});

it.each(["edit", "new review", "discard confirmation"])(
  "retires the private %s without navigation when user ownership ends",
  async (draft) => {
    let retire = () => {};
    function OwnershipBoundary() {
      const client = useQueryClient();
      useEffect(() => {
        retire = () => beginUserChange(client);
      }, [client]);
      return null;
    }
    const user = userEvent.setup();
    const view = render(
      <EntryDialogHost>
        <OwnershipBoundary />
        <Opener edit={draft === "edit"} />
      </EntryDialogHost>,
    );
    const location = screen.getByRole("status", { name: "Current location" });
    const original = location.textContent;
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    const review = screen.getByRole("textbox", { name: "Review" });
    await waitFor(() => expect(review).toBeEnabled());
    if (draft === "edit") expect(review).toHaveValue(entry.review);
    else await user.type(review, "Private unfinished review");
    if (draft === "discard confirmation") {
      await user.click(screen.getByRole("button", { name: "Cancel" }));
      expect(
        await screen.findByRole("alertdialog", {
          name: "Discard your review?",
        }),
      ).toBeVisible();
    }

    act(() => retire());
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    expect(review).not.toBeInTheDocument();
    expect(location.textContent).toBe(original);

    // a later owner's entry point opens a fresh form in the same host and route
    view.rerender(
      <EntryDialogHost>
        <OwnershipBoundary />
        <Opener />
      </EntryDialogHost>,
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  },
);

it("retires an opening whose owner ended before its listener was installed", async () => {
  function RetiringOpener() {
    const { open } = useEntryDialog();
    const client = useQueryClient();
    return (
      <button
        onClick={() => {
          open({ film, entry, dateOn: true, filmChangeable: false });
          beginUserChange(client);
        }}
      >
        Open expired entry
      </button>
    );
  }
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <RetiringOpener />
    </EntryDialogHost>,
  );
  await user.click(screen.getByRole("button", { name: "Open expired entry" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.queryByDisplayValue(entry.review)).not.toBeInTheDocument();
});

it("shows save progress and leaves a newly opened draft intact when an earlier save finishes", async () => {
  const held = gate();
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, async () => {
      await held.wait;
      return HttpResponse.json(
        mockEntryCreate({
          entry: freshEntry(),
          record: createMockUserMovieData({
            user_watched: true,
            has_entries: true,
          }),
        }),
        { status: 201 },
      );
    }),
  );
  const user = userEvent.setup();
  const view = render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  try {
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("button", { name: "Saving…" }),
    ).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Review" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Open entry" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Review" }),
      "New draft",
    );
    held.release();
    await waitFor(() => expect(screen.getByText("Logged.")).toBeVisible());
    expect(screen.getByRole("dialog", { name: "Review or log" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
      "New draft",
    );
  } finally {
    held.release();
    view.unmount();
  }
});

async function saveHeldReview(edit: boolean) {
  const held = gate();
  let refusal: number | undefined;
  const record = createMockUserMovieData({
    user_watched: true,
    has_entries: true,
  });
  const saved = { ...entry, review: "Being saved" };
  const answer = (response: object, status: number) => async () => {
    await held.wait;
    return refusal
      ? HttpResponse.json({ detail: "Refused" }, { status: refusal })
      : HttpResponse.json(response, { status });
  };
  server.use(
    http.post(
      `${apiBaseUrl}/user-movie-data/1/entries`,
      answer(mockEntryCreate({ entry: saved, record }), 201),
    ),
    http.patch(
      `${apiBaseUrl}/user-movie-data/1/entries/7`,
      answer(mockEntryEdit({ entry: saved, record }, record), 200),
    ),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener edit={edit} />
    </EntryDialogHost>,
  );
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  const review = screen.getByRole("textbox", { name: "Review" });
  await waitFor(() => expect(review).toBeEnabled());
  await user.clear(review);
  await user.type(review, "Being saved");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("button", { name: "Saving…" });
  return {
    user,
    land: () => held.release(),
    fail: (status = 429) => {
      refusal = status;
      held.release();
    },
    question: () =>
      screen.findByRole("alertdialog", { name: "Still saving your review" }),
  };
}
const noDialogs = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

it.each([
  { method: "Cancel", edit: true },
  { method: "Close", edit: false },
  { method: "Escape", edit: true },
])(
  "$method during a changed review's save says so, and closing leaves the save running (editing: $edit)",
  async ({ method, edit }) => {
    const { user, land, question } = await saveHeldReview(edit);
    try {
      const close = async () => {
        if (method === "Escape") await user.keyboard("{Escape}");
        else await user.click(screen.getByRole("button", { name: method }));
      };
      await close();
      expect(await question()).toHaveAccessibleDescription(
        "If the save fails, what you typed will be lost.",
      );
      await user.click(screen.getByRole("button", { name: "Keep open" }));
      await waitFor(() =>
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
      );
      expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
        "Being saved",
      );
      await close();
      await user.click(
        within(await question()).getByRole("button", { name: "Close" }),
      );
      await noDialogs();
      land();
      await waitFor(() =>
        expect(
          screen.getByText(edit ? "Entry updated." : "Logged."),
        ).toBeVisible(),
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      land();
    }
  },
);

it("says a review changed elsewhere wasn't saved once its form is closed", async () => {
  const { user, fail, question } = await saveHeldReview(true);
  try {
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(
      within(await question()).getByRole("button", { name: "Close" }),
    );
    await noDialogs();
    fail(409);
    expect(
      await screen.findByRole("status", {
        name: "This review was changed elsewhere.",
      }),
    ).toHaveAccessibleDescription("Your changes weren't saved.");
  } finally {
    fail(409);
  }
});

it("a save that lands closes its form and the open question", async () => {
  const { user, land, question } = await saveHeldReview(true);
  try {
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await question();
    land();
    await waitFor(() =>
      expect(screen.getByText("Entry updated.")).toBeVisible(),
    );
    await noDialogs();
  } finally {
    land();
  }
});

it("a save that fails under the open question leaves the discard question", async () => {
  const { user, fail, question } = await saveHeldReview(true);
  try {
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await question();
    fail();
    const discard = await screen.findByRole("alertdialog", {
      name: "Discard your review?",
    });
    expect(discard).toHaveAccessibleDescription(
      "Your changes to this review will be lost.",
    );
    expect(
      within(discard).getByRole("button", { name: "Discard" }),
    ).toBeVisible();
    await user.click(
      within(discard).getByRole("button", { name: "Keep editing" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue(
      "Being saved",
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  } finally {
    fail();
  }
});

it("a review found changed elsewhere brings the discard question while Save is still off", async () => {
  const { user, fail, question } = await saveHeldReview(true);
  try {
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await question();
    fail(409);
    await screen.findByRole("status", {
      name: "This review was changed elsewhere.",
    });
    await screen.findByRole(
      "alertdialog",
      { name: "Discard your review?" },
      { timeout: 500 },
    );
    expect(
      screen.getByRole("button", { name: "Saving…", hidden: true }),
    ).toBeDisabled();
  } finally {
    fail(409);
  }
});

it("reopening after saving a changed review has no discard prompt", async () => {
  server.use(
    http.post(`${apiBaseUrl}/user-movie-data/1/entries`, () =>
      HttpResponse.json(
        mockEntryCreate({
          entry: { ...freshEntry(), review: "Saved review" },
          record: createMockUserMovieData({
            user_watched: true,
            has_entries: true,
          }),
        }),
        { status: 201 },
      ),
    ),
  );
  const user = userEvent.setup();
  render(
    <EntryDialogHost>
      <Opener />
    </EntryDialogHost>,
  );
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
  );
  await user.type(
    screen.getByRole("textbox", { name: "Review" }),
    "Saved review",
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  await user.click(screen.getByRole("button", { name: "Open entry" }));
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: "Review" })).toBeEnabled(),
  );
  expect(screen.getByRole("textbox", { name: "Review" })).toHaveValue("");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});
