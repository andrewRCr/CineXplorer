import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { mockViewport } from "@tests/helpers/viewport";
import { PeopleRow } from "@/components/movie/detail/PeopleRow";

const people = Array.from({ length: 14 }, (_, index) => ({
  id: index + 1,
  name: `Person ${index + 1}`,
  profilePath: null,
  character: "Detective",
  detail: "Detective",
}));

function supplyRowGeometry(
  viewport: number,
  width: number | (() => number),
  fullWidth: number,
) {
  const readWidth = typeof width === "number" ? () => width : width;
  mockViewport(viewport, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    readWidth,
  );
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(
    fullWidth,
  );
  const readBounds = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this instanceof HTMLUListElement)
        return new DOMRect(0, 0, readWidth(), 150);
      if (this instanceof HTMLLIElement) {
        // the geometry stub positions each card by its list's scroll offset
        // eslint-disable-next-line testing-library/no-node-access
        const list = this.parentElement;
        if (list) {
          // eslint-disable-next-line testing-library/no-node-access
          const index = Array.from(list.children).indexOf(this);
          return new DOMRect(index * 128 + 8 - list.scrollLeft, 8, 112, 134);
        }
      }
      return readBounds.call(this);
    },
  );
  return vi
    .spyOn(HTMLElement.prototype, "scrollTo")
    .mockImplementation(function (
      this: HTMLElement,
      options: ScrollToOptions | number = {},
    ) {
      if (typeof options === "object") this.scrollLeft = options.left ?? 0;
      fireEvent.scroll(this);
    });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("names the section with its level-two heading and lists its people", () => {
  mockViewport(390, 800);
  render(<PeopleRow title="Cast" label="cast" people={people} />);

  const row = within(screen.getByRole("region", { name: "Cast" }));
  const heading = row.getByRole("heading", { name: "Cast", level: 2 });
  expect(screen.getByRole("region", { name: "Cast" })).toHaveAttribute(
    "aria-labelledby",
    heading.id,
  );
  const list = within(row.getByRole("list"));
  const items = list.getAllByRole("listitem");
  expect(items).toHaveLength(people.length);
  for (const [index, { id, name }] of people.entries()) {
    const item = items[index];
    if (!item) throw new Error(`Missing the list item for ${name}`);
    const link = within(item).getByRole("link", { name });
    expect(within(item).getAllByRole("link")).toEqual([link]);
    expect(link).toHaveAttribute("href", `/person/${id}`);
  }
});

it.each([
  { title: "Cast", label: "cast", reducedMotion: false },
  { title: "Crew", label: "crew", reducedMotion: true },
])(
  "pages $label with a named arrow on each edge with more",
  async ({ title, label, reducedMotion }) => {
    const scrollTo = supplyRowGeometry(768, 768, 1792);
    const matchMedia = vi.mocked(window.matchMedia).getMockImplementation();
    if (!matchMedia) throw new Error("Expected a viewport media mock");
    vi.spyOn(window, "matchMedia").mockImplementation((query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? { ...matchMedia(query), matches: reducedMotion }
        : matchMedia(query),
    );
    render(<PeopleRow title={title} label={label} people={people} />);
    const list = screen.getByRole("list");
    const previous = { name: `Previous ${label}` };
    const next = { name: `Next ${label}` };
    const behavior = reducedMotion ? "auto" : "smooth";
    const user = userEvent.setup();

    expect(screen.queryByRole("button", previous)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", next));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 768, behavior });
    expect(list.scrollLeft).toBe(768);

    const previousArrow = screen.getByRole("button", previous);
    await user.click(screen.getByRole("button", next));
    expect(list.scrollLeft).toBe(1024);
    await waitFor(() =>
      expect(screen.queryByRole("button", next)).not.toBeInTheDocument(),
    );

    await user.click(previousArrow);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 256, behavior });
    expect(list.scrollLeft).toBe(256);
  },
);

it("moves focus to the first whole person when the focused arrow pages to the end", async () => {
  supplyRowGeometry(768, 768, 1792);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  const list = screen.getByRole("list");
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole("button", { name: "Next crew" })).toHaveFocus();

  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Next crew" })).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Next crew" }),
    ).not.toBeInTheDocument(),
  );
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Person 9" })).toHaveFocus(),
  );
  expect(list.scrollLeft).toBe(1024);
});

it("leaves focus where the visitor put it when the row reaches its end after they left the arrow", async () => {
  supplyRowGeometry(768, 768, 1792);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  const list = screen.getByRole("list");
  const user = userEvent.setup();
  screen.getByRole("button", { name: "Next crew" }).focus();
  await user.click(document.body);

  list.scrollTo({ left: 1024 });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Next crew" }),
    ).not.toBeInTheDocument(),
  );
  // focus moves only once the row has been still for two frames
  await act(async () => {
    for (let frame = 0; frame < 6; frame++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  expect(document.body).toHaveFocus();
});

it("moves focus to the first whole person when the focused arrow leaves below md", async () => {
  supplyRowGeometry(768, 768, 1792);
  const viewport = mockViewport(768, 800);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole("button", { name: "Next crew" })).toHaveFocus();

  viewport.resize(767, 800);
  await waitFor(() => expect(screen.queryAllByRole("button")).toHaveLength(0));
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Person 1" })).toHaveFocus(),
  );
  expect(screen.getByRole("list")).toHaveProperty("scrollLeft", 0);
});

it.each([
  { case: "brings the person who has focus along", scrolled: 0, first: 4 },
  { case: "stays where the visitor scrolled to", scrolled: 1024, first: 11 },
])("$case when the row narrows", ({ scrolled, first }) => {
  let width = 768;
  let resize = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class implements ResizeObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      constructor(callback: ResizeObserverCallback) {
        resize = () => callback([], this);
      }
    },
  );
  supplyRowGeometry(768, () => width, 1792);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  const list = screen.getByRole("list");
  const link = screen.getByRole("link", { name: "Person 5" });
  act(() => link.focus());
  list.scrollLeft = scrolled;
  fireEvent.scroll(list);

  // six people across become three
  width = 392;
  act(resize);

  const stride = (376 - 2 * 16) / 3 + 16;
  expect(list.scrollLeft).toBeCloseTo(first * stride);
  expect(link).toHaveFocus();
});

/** records what each resize and child-list observer watches, and the scroll handlers each element holds */
function watchObservers() {
  const watching = new Map<object, Set<Node>>();
  const observe = (observer: object, target: Node) => {
    const targets = watching.get(observer) ?? new Set<Node>();
    targets.add(target);
    watching.set(observer, targets);
  };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(target: Element) {
        observe(this, target);
      }
      unobserve(target: Element) {
        watching.get(this)?.delete(target);
      }
      disconnect() {
        watching.delete(this);
      }
    },
  );
  vi.stubGlobal(
    "MutationObserver",
    class extends MutationObserver {
      override observe(target: Node, options?: MutationObserverInit) {
        observe(this, target);
        super.observe(target, options);
      }
      override disconnect() {
        watching.delete(this);
        super.disconnect();
      }
    },
  );
  const added = vi.spyOn(EventTarget.prototype, "addEventListener");
  const removed = vi.spyOn(EventTarget.prototype, "removeEventListener");
  const scrollCalls = (spy: typeof added | typeof removed, list: Node) =>
    spy.mock.calls.filter(
      ([type], call) => type === "scroll" && spy.mock.contexts[call] === list,
    ).length;
  return {
    watching,
    watchingTarget: (target: Node) =>
      [...watching.values()].filter((targets) => targets.has(target)).length,
    uniqueTargets: () =>
      new Set([...watching.values()].flatMap((targets) => [...targets])),
    scrollHandlers: (list: Node) =>
      scrollCalls(added, list) - scrollCalls(removed, list),
  };
}

it("keeps its scrolling list out of the Tab order, which Firefox would add it to", () => {
  render(<PeopleRow title="Cast" label="cast" people={people} />);

  expect(screen.getByRole("list")).toHaveAttribute("tabindex", "-1");
});

it("lets go of the list's observers each time the list goes, and watches the next one", () => {
  mockViewport(1280, 800);
  const { watching, watchingTarget, uniqueTargets } = watchObservers();

  const view = render(<PeopleRow title="Cast" label="cast" people={people} />);
  const first = screen.getByRole("list");
  expect(watchingTarget(first)).toBe(2);
  expect(uniqueTargets().size).toBe(2);
  // with nobody to show the row lets its list go, and builds another when people return
  view.rerender(<PeopleRow title="Cast" label="cast" people={[]} />);
  expect(watchingTarget(first)).toBe(0);
  expect(watching.size).toBe(0);
  view.rerender(<PeopleRow title="Cast" label="cast" people={people} />);
  const next = screen.getByRole("list");
  expect(watchingTarget(next)).toBe(2);
  expect(uniqueTargets().size).toBe(2);

  view.unmount();
  expect(watching.size).toBe(0);
});

it("watches its list once through StrictMode's second attach, and lets all of it go with the list", () => {
  mockViewport(1280, 800);
  const { watching, watchingTarget, uniqueTargets, scrollHandlers } =
    watchObservers();

  // StrictMode at the root, as the app runs, attaches the list, lets it go and attaches it again
  const view = render(<PeopleRow title="Cast" label="cast" people={people} />, {
    reactStrictMode: true,
  });
  const list = screen.getByRole("list");
  expect(watchingTarget(list)).toBe(2);
  expect(uniqueTargets().size).toBe(2);
  expect(scrollHandlers(list)).toBe(1);

  view.unmount();
  expect(watching.size).toBe(0);
  expect(scrollHandlers(list)).toBe(0);
});

it("has no arrows below md even with people on both sides", () => {
  supplyRowGeometry(767, 751, 1700);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  const list = screen.getByRole("list");
  list.scrollLeft = 500;
  fireEvent.scroll(list);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});

it.each([
  { title: "Cast", label: "cast" },
  { title: "Crew", label: "crew" },
])(
  "names the $title list and puts only its people in the Tab order",
  async ({ title, label }) => {
    mockViewport(390, 800);
    render(
      <>
        <PeopleRow title={title} label={label} people={people.slice(0, 2)} />
        <button>After people</button>
      </>,
    );
    const row = within(screen.getByRole("region", { name: title }));
    const heading = row.getByRole("heading", { name: title, level: 2 });
    const list = row.getByRole("list");
    expect(list).toHaveAccessibleName(title);
    expect(list).toHaveAttribute("aria-labelledby", heading.id);

    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("link", { name: "Person 1" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Person 2" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "After people" })).toHaveFocus();
  },
);

it("leaves out the section, heading and action when nobody is credited", () => {
  mockViewport(1280, 800);
  render(
    <PeopleRow
      title="Cast"
      label="cast"
      people={[]}
      action={<a href="/cast">Full cast and crew</a>}
    />,
  );
  expect(
    screen.queryByRole("region", { name: "Cast" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Cast" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Full cast and crew" }),
  ).not.toBeInTheDocument();
});
