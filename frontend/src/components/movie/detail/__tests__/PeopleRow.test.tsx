import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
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

function supplyRowGeometry(viewport: number, width: number, fullWidth: number) {
  mockViewport(viewport, 800);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(
    fullWidth,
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
  expect(list.getAllByRole("listitem")).toHaveLength(people.length);
  for (const person of people) {
    expect(list.getByText(person.name, { exact: true })).toBeVisible();
  }
  expect(list.queryByRole("link")).not.toBeInTheDocument();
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

it("moves focus to the list when the focused arrow pages to the row's end", async () => {
  supplyRowGeometry(768, 768, 1792);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  const list = screen.getByRole("list");
  const user = userEvent.setup();
  screen.getByRole("button", { name: "Next crew" }).focus();

  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Next crew" })).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Next crew" }),
    ).not.toBeInTheDocument(),
  );
  expect(list).toHaveFocus();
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
  expect(list).not.toHaveFocus();
  expect(document.body).toHaveFocus();
});

it("moves focus to the list when the arrows leave below md with one focused", async () => {
  supplyRowGeometry(768, 768, 1792);
  const viewport = mockViewport(768, 800);
  render(<PeopleRow title="Crew" label="crew" people={people} />);
  screen.getByRole("button", { name: "Next crew" }).focus();

  viewport.resize(767, 800);
  await waitFor(() => expect(screen.queryAllByRole("button")).toHaveLength(0));
  expect(screen.getByRole("list")).toHaveFocus();
});

/** records what each resize and child-list observer watches, and the scroll handlers each element holds */
function watchObservers() {
  const watching = new Map<object, Node>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(target: Element) {
        watching.set(this, target);
      }
      unobserve() {}
      disconnect() {
        watching.delete(this);
      }
    },
  );
  vi.stubGlobal(
    "MutationObserver",
    class extends MutationObserver {
      override observe(target: Node, options?: MutationObserverInit) {
        watching.set(this, target);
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
    watchingList: (list: Node) =>
      [...watching.values()].filter((target) => target === list).length,
    scrollHandlers: (list: Node) =>
      scrollCalls(added, list) - scrollCalls(removed, list),
  };
}

it("lets go of the list's observers each time the list goes, and watches the next one", () => {
  mockViewport(1280, 800);
  const { watching, watchingList } = watchObservers();

  const view = render(<PeopleRow title="Cast" label="cast" people={people} />);
  const first = screen.getByRole("list");
  expect(watchingList(first)).toBe(2);
  // with nobody to show the row lets its list go, and builds another when people return
  view.rerender(<PeopleRow title="Cast" label="cast" people={[]} />);
  expect(watchingList(first)).toBe(0);
  view.rerender(<PeopleRow title="Cast" label="cast" people={people} />);
  expect(watchingList(screen.getByRole("list"))).toBe(2);

  view.unmount();
  expect(watching.size).toBe(0);
});

it("watches its list once through StrictMode's second attach, and lets all of it go with the list", () => {
  mockViewport(1280, 800);
  const { watching, watchingList, scrollHandlers } = watchObservers();

  // StrictMode at the root, as the app runs, attaches the list, lets it go and attaches it again
  const view = render(<PeopleRow title="Cast" label="cast" people={people} />, {
    reactStrictMode: true,
  });
  const list = screen.getByRole("list");
  expect(watchingList(list)).toBe(2);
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
  "uses the $title heading to name the list and gives it one Tab stop",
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
    expect(list).toHaveAttribute("tabindex", "0");

    const user = userEvent.setup();
    await user.tab();
    expect(list).toHaveFocus();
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
