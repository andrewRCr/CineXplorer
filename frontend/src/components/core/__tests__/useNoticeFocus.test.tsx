import { useRef, useState } from "react";
import { Dialog, Portal } from "@chakra-ui/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { settleToastSubscriptions } from "@tests/helpers/toast";
import { noticeNext, noticeOrigin, useNoticeFocus } from "../useNoticeFocus";

function Page({ closed = false }) {
  const [opened, setOpen] = useState(false);
  const open = opened && !closed;
  const [dialog, setDialog] = useState<HTMLDivElement | null>(null);
  const after = useRef<HTMLButtonElement>(null);
  const finalFocusEl = () => after.current;
  useNoticeFocus(dialog, open, finalFocusEl);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <button ref={after}>After</button>
      <Dialog.Root
        open={open}
        onOpenChange={(change) => setOpen(change.open)}
        trapFocus={false}
        restoreFocus={false}
        unmountOnExit
      >
        <Portal>
          <Dialog.Positioner>
            <Dialog.Content ref={setDialog} aria-label="Films">
              <button>First</button>
              <button>Middle</button>
              <button>Last</button>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
      <Toaster />
    </>
  );
}

const button = (name: string) => screen.getByRole("button", { name });
const notice = (name: string) => screen.getByRole("status", { name });

/** opens the dialog with a notice for each id, the last of them the newest, and focus on a control */
async function openWith(ids: string[], control: string) {
  const user = userEvent.setup();
  const { rerender } = render(<Page />);
  await settleToastSubscriptions();
  await user.click(button("Open"));
  await waitFor(() => expect(button("First")).toHaveFocus());
  for (const id of ids)
    act(() => {
      toaster.success({
        id,
        title: id,
        action: { label: `Undo ${id}`, onClick: () => {} },
      });
    });
  for (const id of ids) await screen.findByRole("status", { name: id });
  act(() => button(control).focus());
  return { user, close: () => rerender(<Page closed />) };
}

beforeEach(() => {
  // jsdom lays nothing out, and only what is drawn is a stop
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    new DOMRect(0, 0, 10, 10),
  ] as unknown as DOMRectList);
});
afterEach(() => {
  act(() => toaster.remove());
  vi.restoreAllMocks();
});

it("goes through the notices from the dialog's last control to its first, and back", async () => {
  const { user } = await openWith(["old", "new"], "Last");
  const stops = [
    notice("new"),
    button("Undo new"),
    notice("old"),
    button("Undo old"),
  ];
  for (const stop of [...stops, button("First")]) {
    await user.tab();
    expect(stop).toHaveFocus();
  }
  for (const stop of [...stops.reverse(), button("Last")]) {
    await user.tab({ shift: true });
    expect(stop).toHaveFocus();
  }
});

it("goes round the dialog alone while no notice shows", async () => {
  const { user } = await openWith([], "Last");
  await user.tab();
  expect(button("First")).toHaveFocus();
  await user.tab({ shift: true });
  expect(button("Last")).toHaveFocus();
});

it("stays where it is in a notice as another is dismissed by its id", async () => {
  const { user } = await openWith(["old", "new"], "Last");
  await user.tab();
  await user.tab();
  expect(button("Undo new")).toHaveFocus();
  act(() => toaster.dismiss("old"));
  await waitFor(() =>
    expect(screen.queryByRole("status", { name: "old" })).toBeNull(),
  );
  expect(button("Undo new")).toHaveFocus();
  expect(noticeOrigin.current).toBe(button("Last"));
});

it("stays on a control as a notice is dismissed by its id", async () => {
  await openWith(["old", "new"], "Middle");
  act(() => toaster.dismiss("new"));
  await waitFor(() =>
    expect(screen.queryByRole("status", { name: "new" })).toBeNull(),
  );
  expect(button("Middle")).toHaveFocus();
});

it.each([
  { showing: ["only"], leaving: "only", how: "dismiss" },
  { showing: ["old", "new"], leaving: "new", how: "dismiss" },
  { showing: ["only"], leaving: "only", how: "remove" },
  { showing: ["old", "new"], leaving: "new", how: "remove" },
] as const)(
  "returns to the control as the focused notice of $showing leaves by $how",
  async ({ showing, leaving, how }) => {
    const { user } = await openWith([...showing], "Last");
    await user.tab();
    expect(notice(leaving)).toHaveFocus();
    act(() => toaster[how](leaving));
    await waitFor(() =>
      expect(screen.queryByRole("status", { name: leaving })).toBeNull(),
    );
    expect(button("Last")).toHaveFocus();
    expect(noticeOrigin.current).toBeNull();
    // the notices' own clock and memory of focus move nothing afterward
    await settleToastSubscriptions();
    expect(button("Last")).toHaveFocus();
  },
);

it("returns on Escape to the control named in place of the one it came from", async () => {
  const { user } = await openWith(["only"], "Last");
  await user.tab();
  noticeOrigin.current = button("Middle");
  await user.keyboard("{Escape}");
  expect(button("Middle")).toHaveFocus();
  expect(notice("only")).toHaveAttribute("data-state", "open");
  expect(screen.getByRole("dialog")).toBeVisible();
});

it("returns to the dialog's first control where the one it came from can't take focus", async () => {
  const { user } = await openWith(["only"], "Last");
  await user.tab();
  button("Last").setAttribute("disabled", "");
  await user.keyboard("{Escape}");
  expect(button("First")).toHaveFocus();
});

it("keeps focus on the control as a notice is pressed", async () => {
  const { user } = await openWith(["only"], "Middle");
  await user.click(notice("only"));
  expect(button("Middle")).toHaveFocus();
  await user.click(button("Undo only"));
  await waitFor(() =>
    expect(screen.queryByRole("status", { name: "only" })).toBeNull(),
  );
  expect(button("Middle")).toHaveFocus();
});

it("sends back focus that arrives in a notice without Tab", async () => {
  await openWith(["only"], "Middle");
  act(() => button("Undo only").focus());
  expect(button("Middle")).toHaveFocus();
});

it("goes where closing the dialog puts focus when a notice has it then", async () => {
  const { user, close } = await openWith(["only"], "Last");
  await user.tab();
  close();
  await waitFor(() => expect(button("After")).toHaveFocus());
  expect(notice("only")).toHaveAttribute("data-state", "open");
  expect(noticeOrigin.current).toBeNull();
});

it("puts a named notice's button between its control and the next one", async () => {
  const { user } = await openWith(["named", "newest"], "First");
  noticeNext.current = { control: button("First"), id: "named" };
  await user.tab();
  expect(button("Undo named")).toHaveFocus();
  await user.tab({ shift: true });
  expect(button("First")).toHaveFocus();
  await user.tab();
  expect(button("Undo named")).toHaveFocus();
  await user.tab();
  expect(button("Middle")).toHaveFocus();

  // focus has been on another control since
  await user.tab({ shift: true });
  await user.tab();
  expect(button("Middle")).toHaveFocus();
});

it("passes over a named notice that is on its way out", async () => {
  const { user } = await openWith(["named"], "First");
  noticeNext.current = { control: button("First"), id: "named" };
  act(() => toaster.dismiss("named"));
  await waitFor(() =>
    expect(notice("named")).toHaveAttribute("data-state", "closed"),
  );
  await user.tab();
  expect(button("Middle")).toHaveFocus();
});
