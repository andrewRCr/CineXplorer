import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { resolveTokenStyle, styleSystem } from "@tests/helpers/theme-styles";
import {
  PriorityToaster,
  priorityToaster,
  Toaster,
  toaster,
} from "@/components/core/chakra/toaster";

afterEach(() =>
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  }),
);

const isSemibold = (text: HTMLElement) =>
  getComputedStyle(text).fontWeight ===
  resolveTokenStyle(text, "font-weight", "var(--chakra-font-weights-semibold)");

it("a notice's title and description run on as one line of text, with the title bold", async () => {
  render(<Toaster />, { system: styleSystem });
  await act(async () => {
    toaster.success({ title: "Watched.", description: "Off your watchlist." });
  });
  const notice = await screen.findByRole("status", { name: "Watched." });
  expect(notice).toHaveAccessibleDescription("Off your watchlist.");
  expect(notice).toHaveTextContent(/^Watched\. Off your watchlist\.$/);
  const title = within(notice).getByText("Watched.");
  const description = within(notice).getByText("Off your watchlist.");
  await act(async () => {
    expect(getComputedStyle(title).display).toBe("inline");
    expect(getComputedStyle(description).display).toBe("inline");
    expect(isSemibold(title)).toBe(true);
    expect(isSemibold(description)).toBe(false);
  });
});

it("a notice with a title alone shows just that, in bold", async () => {
  render(<Toaster />, { system: styleSystem });
  await act(async () => {
    toaster.success({ title: "Added to watchlist." });
  });
  const notice = await screen.findByRole("status", {
    name: "Added to watchlist.",
  });
  expect(notice).toHaveAccessibleDescription("");
  expect(notice).toHaveTextContent(/^Added to watchlist\.$/);
  const title = within(notice).getByText("Added to watchlist.");
  await act(async () => expect(isSemibold(title)).toBe(true));
});

it.each([
  { place: "foot", store: toaster },
  { place: "top", store: priorityToaster },
])("a 25th notice at the window's $place shows at once", async ({ store }) => {
  render(
    <>
      <PriorityToaster />
      <Toaster />
    </>,
  );
  await act(async () => {
    for (let notice = 1; notice <= 25; notice++)
      store.success({ title: `Notice ${notice}` });
  });
  expect(screen.getByRole("status", { name: "Notice 25" })).toBeInTheDocument();
  expect(screen.getAllByRole("status")).toHaveLength(25);
});
