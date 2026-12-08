import { useState } from "react";
import { Box, Dialog, useBreakpointValue } from "@chakra-ui/react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it } from "vitest";
import { useDragOrder } from "@/hooks/movie/useDragOrder";
import { dragPoint, supplyDragGeometry } from "@tests/helpers/drag-geometry";
import { TestProviders } from "@tests/helpers/test-providers";
import { mockViewport } from "@tests/helpers/viewport";

const initial = [1, 2, 3, 4, 5];
type Axis = "x" | "y";

function Order({
  axis = "x",
  films = initial,
}: {
  axis?: Axis;
  films?: number[];
}) {
  const [ordered, setOrdered] = useState<number[] | null>(null);
  const [moves, setMoves] = useState(0);
  const [opened, setOpened] = useState(0);
  const itemIds = ordered ?? films;
  const desktop = useBreakpointValue({ base: false, md: true }, { ssr: false });
  const { itemProps, handleProps } = useDragOrder({
    axis,
    mode: axis === "x" ? "card" : "handle",
    enabled: axis === "y" || desktop === true,
    itemIds,
  });
  return (
    <>
      <ul aria-label="Films" style={{ scrollSnapType: `${axis} mandatory` }}>
        {itemIds.map((id, index) => (
          <li
            key={id}
            {...itemProps(index, (place) => {
              const next = itemIds.filter((film) => film !== id);
              next.splice(place - 1, 0, id);
              setOrdered(next);
              setMoves((count) => count + 1);
            })}
          >
            <a
              href={`/movie/${id}`}
              draggable={false}
              onClick={(event) => {
                event.preventDefault();
                setOpened((count) => count + 1);
              }}
            >
              Film {id}
            </a>
            <input
              aria-label={`Place of Film ${id}`}
              value={index + 1}
              readOnly
            />
            {axis === "y" && <Box {...handleProps}>Grip {id}</Box>}
          </li>
        ))}
      </ul>
      <output aria-label="Moves">{moves}</output>
      <output aria-label="Opened films">{opened}</output>
    </>
  );
}

function renderOrder({
  axis = "x",
  width = 768,
  start = 0,
  dialog = false,
}: {
  axis?: Axis;
  width?: number;
  start?: number;
  dialog?: boolean;
} = {}) {
  mockViewport(width, 800);
  const view = (films: number[]) =>
    dialog ? (
      <Dialog.Root defaultOpen>
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Title>Arrange</Dialog.Title>
            <Order axis={axis} films={films} />
          </Dialog.Content>
        </Dialog.Positioner>
      </Dialog.Root>
    ) : (
      <Order axis={axis} films={films} />
    );
  const { rerender } = render(view(initial), { wrapper: TestProviders });
  const list = screen.getByRole("list", { name: "Films" });
  supplyDragGeometry(list, axis, { start });
  return {
    list,
    changeFilms: (films: number[]) => rerender(view(films)),
  };
}

const link = (id: number) => screen.getByRole("link", { name: `Film ${id}` });
const place = (id: number) =>
  screen.getByRole("textbox", { name: `Place of Film ${id}` });
const handle = (id: number) => screen.getByText(`Grip ${id}`);
const moves = () => screen.getByRole("status", { name: "Moves" });
const opened = () => screen.getByRole("status", { name: "Opened films" });
const filmOrder = (list: HTMLElement) =>
  within(list)
    .getAllByRole("link")
    .map((film) => film.textContent);

async function expectIdleOrder(
  list: HTMLElement,
  order: number[],
  count: number,
) {
  await waitFor(() =>
    expect(list.style.scrollSnapType).toMatch(/^[xy] mandatory$/),
  );
  expect(filmOrder(list)).toEqual(order.map((id) => `Film ${id}`));
  expect(moves()).toHaveTextContent(String(count));
}

function startRow(list: HTMLElement, pointerId = 1) {
  fireEvent.pointerDown(link(1), dragPoint("x", 40, "mouse", pointerId));
  fireEvent.pointerMove(list, dragPoint("x", 140, "mouse", pointerId));
  expect(list.style.scrollSnapType).toBe("none");
}

it("drops the original film at the horizontal place reached across a scroll", async () => {
  const { list } = renderOrder({ start: 100 });
  fireEvent.pointerDown(link(2), dragPoint("x", 40));
  fireEvent.pointerMove(list, dragPoint("x", 140));
  expect(list.hasPointerCapture(1)).toBe(true);
  expect(list.style.scrollSnapType).toBe("none");
  list.scrollLeft = 200;
  fireEvent.pointerUp(list, dragPoint("x", 140));
  await expectIdleOrder(list, [1, 3, 4, 2, 5], 1);
  expect(list.hasPointerCapture(1)).toBe(false);
});

it.each([
  { label: "outside the list", end: dragPoint("x", 140, "mouse", 1, 100) },
  { label: "back in its original place", end: dragPoint("x", 40) },
])("sends no move when a film is dropped $label", async ({ end }) => {
  const { list } = renderOrder();
  startRow(list);
  fireEvent.pointerUp(list, end);
  await expectIdleOrder(list, initial, 0);
});

it("opens a film after a short press and still lets the film drag", async () => {
  const { list } = renderOrder();
  fireEvent.pointerDown(link(1), dragPoint("x", 40));
  fireEvent.pointerMove(link(1), dragPoint("x", 43));
  fireEvent.pointerUp(link(1), dragPoint("x", 43));
  fireEvent.click(link(1), { detail: 1 });
  expect(opened()).toHaveTextContent("1");
  expect(moves()).toHaveTextContent("0");
  startRow(list);
  fireEvent.pointerUp(list, dragPoint("x", 140));
  await expectIdleOrder(list, [2, 1, 3, 4, 5], 1);
});

it("blocks the click from a drop and lets the next press open the film", async () => {
  const { list } = renderOrder();
  startRow(list);
  fireEvent.pointerUp(list, dragPoint("x", 140));
  fireEvent.click(link(1), { detail: 1 });
  await expectIdleOrder(list, [2, 1, 3, 4, 5], 1);
  expect(opened()).toHaveTextContent("0");
  fireEvent.pointerDown(link(1), dragPoint("x", 140));
  fireEvent.pointerUp(link(1), dragPoint("x", 140));
  fireEvent.click(link(1), { detail: 1 });
  expect(opened()).toHaveTextContent("1");
});

it("cancels with Escape without closing the open dialog", async () => {
  const { list } = renderOrder({ axis: "y", dialog: true });
  const dialog = await screen.findByRole("dialog", { name: "Arrange" });
  await waitFor(() => expect(dialog).toHaveFocus());
  fireEvent.pointerDown(handle(1), dragPoint("y", 40));
  fireEvent.pointerMove(list, dragPoint("y", 140));
  expect(list.style.scrollSnapType).toBe("none");
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.pointerUp(list, dragPoint("y", 140));
  await expectIdleOrder(list, initial, 0);
  expect(dialog).toHaveAttribute("data-state", "open");
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Arrange" }),
    ).not.toBeInTheDocument(),
  );
});

it.each(["cancelled pointer", "lost pointer capture"])(
  "clears a drag after a %s without sending a move",
  async (reason) => {
    const { list } = renderOrder();
    startRow(list);
    if (reason === "cancelled pointer") {
      fireEvent.pointerCancel(list, dragPoint("x", 140));
    } else {
      list.releasePointerCapture(1);
      fireEvent.lostPointerCapture(list, dragPoint("x", 140));
    }
    const snapAfterCancel = list.style.scrollSnapType;
    fireEvent.pointerUp(list, dragPoint("x", 140));
    await expectIdleOrder(list, initial, 0);
    expect(snapAfterCancel).toBe("x mandatory");
  },
);

it.each([
  { label: "membership", changed: [1, 2, 6, 4, 5] },
  { label: "order", changed: [2, 1, 3, 4, 5] },
])("cancels a drag when the films change $label", async ({ changed }) => {
  const { list, changeFilms } = renderOrder();
  startRow(list);
  changeFilms(changed);
  const snapAfterChange = list.style.scrollSnapType;
  fireEvent.pointerUp(list, dragPoint("x", 240));
  await expectIdleOrder(list, changed, 0);
  expect(snapAfterChange).toBe("x mandatory");
});

it.each([
  { label: "a mouse below md", width: 767, type: "mouse", control: false },
  { label: "touch at md", width: 768, type: "touch", control: false },
  { label: "a card control", width: 768, type: "mouse", control: true },
])(
  "keeps the row still when started by $label",
  async ({ width, type, control }) => {
    const { list } = renderOrder({ width });
    fireEvent.pointerDown(
      control ? place(1) : link(1),
      dragPoint("x", 40, type),
    );
    fireEvent.pointerMove(list, dragPoint("x", 140, type));
    const rejected = list.style.scrollSnapType;
    fireEvent.pointerUp(list, dragPoint("x", 140, type));
    expect(rejected).toBe("x mandatory");
    await expectIdleOrder(list, initial, 0);
  },
);

it.each([
  { width: 390, pointerType: "mouse" },
  { width: 390, pointerType: "touch" },
  { width: 1024, pointerType: "mouse" },
  { width: 1024, pointerType: "touch" },
])(
  "moves vertically only from the handle by $pointerType at $width px",
  async ({ width, pointerType }) => {
    const { list } = renderOrder({ axis: "y", width });
    const from = dragPoint("y", 240, pointerType);
    const to = dragPoint("y", 40, pointerType);
    fireEvent.pointerDown(link(3), from);
    fireEvent.pointerMove(list, to);
    const rejected = list.style.scrollSnapType;
    fireEvent.pointerUp(list, to);
    expect(rejected).toBe("y mandatory");
    await expectIdleOrder(list, initial, 0);
    const grip = handle(3);
    expect(grip).toHaveAttribute("aria-hidden", "true");
    expect(grip).toHaveAttribute("tabindex", "-1");
    fireEvent.pointerDown(grip, from);
    fireEvent.pointerMove(list, to);
    expect(list.style.scrollSnapType).toBe("none");
    const items = within(list).getAllByRole("listitem");
    expect(items[0]).toHaveStyle({ transform: "translateY(100px)" });
    fireEvent.pointerUp(list, to);
    await expectIdleOrder(list, [3, 1, 2, 4, 5], 1);
  },
);

it("ignores a second pointer until the first drops its film", async () => {
  const { list } = renderOrder();
  startRow(list);
  fireEvent.pointerDown(link(3), dragPoint("x", 240, "mouse", 2));
  fireEvent.pointerMove(list, dragPoint("x", 40, "mouse", 2));
  expect(list.hasPointerCapture(2)).toBe(false);
  expect(within(list).getAllByRole("listitem")[0]).toHaveStyle({
    transform: "translateX(100px)",
  });
  fireEvent.pointerUp(list, dragPoint("x", 40, "mouse", 2));
  fireEvent.pointerCancel(list, dragPoint("x", 40, "mouse", 2));
  expect(list.style.scrollSnapType).toBe("none");
  expect(moves()).toHaveTextContent("0");
  fireEvent.pointerUp(list, dragPoint("x", 140));
  await expectIdleOrder(list, [2, 1, 3, 4, 5], 1);
});

it.each(["x", "y"] as const)(
  "scrolls along %s on successive frames at an edge",
  async (axis) => {
    const { list } = renderOrder({ axis });
    const scroll = () => (axis === "x" ? list.scrollLeft : list.scrollTop);
    fireEvent.pointerDown(
      axis === "x" ? link(1) : handle(1),
      dragPoint(axis, 40),
    );
    fireEvent.pointerMove(list, dragPoint(axis, 307));
    await waitFor(() => expect(scroll()).toBe(200));
    fireEvent.pointerUp(list, dragPoint(axis, 307));
    await expectIdleOrder(list, [2, 3, 4, 5, 1], 1);
  },
);
