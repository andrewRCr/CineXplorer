import { useQueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, it } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import type { UserMovieDataSchema } from "@/services/userMovieDataService";
import { act, render, screen } from "@tests/helpers/test-renderer";
import { holdToastClock } from "@tests/helpers/toastClock";
import { createMockUserMovieData } from "@tests/mocks/movieData";
import { showEntryFeedback } from "../entryDialogFeedback";
import type { EntrySavedResult } from "../EntryForm";

afterEach(() => act(() => toaster.remove()));

function SavedDialog({ result }: { result: EntrySavedResult }) {
  const client = useQueryClient();
  return (
    <>
      <button onClick={() => showEntryFeedback(client, result)}>Save</button>
      <Toaster />
    </>
  );
}

const watched = { user_watched: true };
const result = (
  kind: EntrySavedResult["kind"],
  before: Partial<UserMovieDataSchema>,
  record: Partial<UserMovieDataSchema>,
): EntrySavedResult => {
  const shared = {
    before: createMockUserMovieData(before),
    record: createMockUserMovieData(record),
    title: "Test film",
    dateOn: true,
    sent: {},
  };
  return kind === "create"
    ? { kind, entryId: 7, ...shared }
    : { kind, ...shared };
};

it.each([
  {
    name: "a log stays eight seconds with its Undo when it changed no mark",
    saved: result("create", watched, watched),
    title: "Logged.",
    duration: 8000,
  },
  {
    name: "a save of one mark stays eight seconds with its Undo",
    saved: result("save", watched, { ...watched, user_rating: 8 }),
    title: "Saved.",
    duration: 8000,
  },
  {
    name: "a save that changed nothing stays four seconds",
    saved: result("save", watched, watched),
    title: "Saved.",
    duration: 4000,
  },
  {
    name: "an edited entry stays four seconds, however many marks changed",
    saved: result("edit", { user_on_watchlist: true }, watched),
    title: "Entry updated.",
    duration: 4000,
  },
])("$name", async ({ saved, title, duration }) => {
  const clock = holdToastClock();
  render(<SavedDialog result={saved} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));
  await clock.expectToLast(
    await screen.findByRole("status", { name: title }),
    duration,
  );
});
