import userEvent from "@testing-library/user-event";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FilmOverview } from "@/components/movie/detail/FilmOverview";

const overview = "A mapmaker follows a signal from a lost lighthouse. "
  .repeat(6)
  .trim();
const tagline = "Some things never wash ashore.";
const lineHeight = 24;
let scrollHeight: number;
let notifyResize: () => void;

beforeEach(() => {
  scrollHeight = 4 * lineHeight;
  notifyResize = () => {};
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    () => scrollHeight,
  );
  const getComputedStyle = window.getComputedStyle;
  vi.stubGlobal("getComputedStyle", (element: Element) => {
    const style = getComputedStyle(element);
    Object.defineProperty(style, "lineHeight", { value: `${lineHeight}px` });
    return style;
  });
  vi.stubGlobal(
    "ResizeObserver",
    class extends ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        notifyResize = () => callback([], this);
      }
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function readMore() {
  return screen.getByRole("button", { name: "Read more" });
}

function showLess() {
  return screen.getByRole("button", { name: "Show less" });
}

it("shows the whole overview without a button when it fits in four lines", () => {
  render(<FilmOverview tagline={null} overview={overview} />);

  expect(screen.getByRole("paragraph")).toHaveTextContent(overview);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("opens and cuts the overview with the same accessible control", async () => {
  scrollHeight = 5 * lineHeight;
  render(<FilmOverview tagline={null} overview={overview} />);
  const user = userEvent.setup();

  expect(readMore()).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("paragraph").id).not.toBe("");
  expect(readMore()).toHaveAttribute(
    "aria-controls",
    screen.getByRole("paragraph").id,
  );

  await user.click(readMore());
  expect(showLess()).toHaveAttribute("aria-expanded", "true");

  await user.click(showLess());
  expect(readMore()).toHaveAttribute("aria-expanded", "false");
});

it.each([
  ["Enter", "{Enter}"],
  ["Space", " "],
])(
  "keeps the button in view when %s opens and cuts the overview",
  async (_, key) => {
    scrollHeight = 5 * lineHeight;
    render(<FilmOverview tagline={null} overview={overview} />);
    const user = userEvent.setup();
    const button = readMore();
    const reveal = vi.spyOn(button, "scrollIntoView");
    // the opened text carries the button below the window
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ y: window.innerHeight + 48, height: 48, width: 96 }),
    );
    act(() => button.focus());

    await user.keyboard(key);
    expect(showLess()).toHaveFocus();
    await waitFor(() =>
      expect(reveal).toHaveBeenCalledWith({ block: "nearest" }),
    );
    reveal.mockClear();
    await user.keyboard(key);
    expect(readMore()).toHaveFocus();
    await waitFor(() =>
      expect(reveal).toHaveBeenCalledWith({ block: "nearest" }),
    );
  },
);

it("leaves the page where it is when a press opens the overview", async () => {
  scrollHeight = 5 * lineHeight;
  render(<FilmOverview tagline={null} overview={overview} />);
  const button = readMore();
  const reveal = vi.spyOn(button, "scrollIntoView");
  vi.spyOn(button, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ y: window.innerHeight + 48, height: 48, width: 96 }),
  );

  await userEvent.setup().click(button);
  expect(showLess()).toBeVisible();
  await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
  expect(reveal).not.toHaveBeenCalled();
});

it("measures after a width change while cut", async () => {
  render(<FilmOverview tagline={null} overview={overview} />);
  scrollHeight = 5 * lineHeight;
  act(() => notifyResize());
  expect(readMore()).toHaveAttribute("aria-expanded", "false");

  scrollHeight = 4 * lineHeight;
  act(() => notifyResize());
  await waitFor(() =>
    expect(screen.queryByRole("button")).not.toBeInTheDocument(),
  );
});

it("measures after a width change while open and keeps the open state", async () => {
  scrollHeight = 5 * lineHeight;
  render(<FilmOverview tagline={null} overview={overview} />);
  await userEvent.setup().click(readMore());

  scrollHeight = 4 * lineHeight;
  act(() => notifyResize());
  await waitFor(() =>
    expect(screen.queryByRole("button")).not.toBeInTheDocument(),
  );

  scrollHeight = 5 * lineHeight;
  act(() => notifyResize());
  expect(showLess()).toHaveAttribute("aria-expanded", "true");
});

it("measures after a font finishes loading without a resize", () => {
  const fonts = Object.assign(new EventTarget(), { status: "loading" });
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: fonts,
  });
  try {
    render(<FilmOverview tagline={null} overview={overview} />);

    scrollHeight = 5 * lineHeight;
    fonts.status = "loaded";
    act(() => {
      fonts.dispatchEvent(new Event("loadingdone"));
    });

    expect(readMore()).toHaveAttribute("aria-expanded", "false");
  } finally {
    Reflect.deleteProperty(document, "fonts");
  }
});

it("shows a tagline alone and renders nothing when both texts are absent", () => {
  const { container, rerender } = render(
    <FilmOverview tagline={tagline} overview={null} />,
  );
  expect(screen.getByRole("paragraph")).toHaveTextContent(tagline);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();

  rerender(<FilmOverview tagline={null} overview={null} />);
  expect(container).toBeEmptyDOMElement();
});
