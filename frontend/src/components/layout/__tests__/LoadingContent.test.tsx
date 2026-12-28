import { StrictMode } from "react";
import { Link, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@tests/helpers/test-renderer";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import LoadingContent from "../LoadingContent";

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const words = (message: string) =>
  screen.queryByText(message, { selector: "p" });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

it("shows and says the current area's words once across handoffs in StrictMode", () => {
  const page = (message: string) => (
    <StrictMode>
      <LiveAnnouncer />
      <main>
        <LoadingContent key={message} message={message} />
      </main>
    </StrictMode>
  );
  const { rerender } = render(page("Reading code"));
  const region = screen.getByRole("status");
  const main = screen.getByRole("main");
  // eslint-disable-next-line testing-library/no-node-access
  const spinner = () => main.querySelector(".chakra-spinner");
  const animation = () =>
    // eslint-disable-next-line testing-library/no-node-access
    getComputedStyle(spinner()?.parentElement?.parentElement ?? main).animation;
  expect(main).toHaveTextContent(/^$/);
  advance(600);
  rerender(page("Checking sign-in"));
  advance(399);
  expect(main).toHaveTextContent(/^$/);
  expect(region).toBeEmptyDOMElement();
  expect(spinner()).toBeNull();
  advance(1);
  expect(words("Checking sign-in")).toBeVisible();
  expect(spinner()).toBeVisible();
  expect(animation()).toContain("fade-in");
  expect(screen.getAllByRole("status")).toEqual([region]);
  advance(100);
  expect(region).toHaveTextContent("Checking sign-in");

  rerender(page("Reading your films"));
  expect(words("Reading your films")).toBeVisible();
  expect(spinner()).toBeVisible();
  expect(animation()).not.toContain("fade-in");
  advance(100);
  expect(region).toHaveTextContent("Checking sign-in");
  advance(6900);
  expect(region).toBeEmptyDOMElement();
  expect(words("Reading your films")).toBeVisible();
});

it.each(["content", "an error"])(
  "starts fresh after showing %s",
  async (end) => {
    const { rerender } = render(<LoadingContent message="First wait" />);
    advance(700);
    expect(words("First wait")).not.toBeInTheDocument();
    rerender(<h1>{end}</h1>);
    expect(screen.getByRole("heading", { name: end })).toBeVisible();
    await Promise.resolve();
    rerender(<LoadingContent message="Next wait" />);
    advance(999);
    expect(words("Next wait")).not.toBeInTheDocument();
    advance(1);
    expect(words("Next wait")).toBeVisible();
  },
);

it("keeps the wait on a query change and restarts on a new path", () => {
  render(
    <>
      <LiveAnnouncer />
      <Link to="/?updated=1">Change query</Link>
      <Link to="/next">Change path</Link>
      <Routes>
        <Route path="/" element={<LoadingContent message="First wait" />} />
        <Route path="/next" element={<LoadingContent message="Next wait" />} />
      </Routes>
    </>,
  );
  advance(800);
  fireEvent.click(screen.getByRole("link", { name: "Change query" }));
  advance(200);
  expect(words("First wait")).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Change path" }));
  advance(999);
  expect(words("Next wait")).not.toBeInTheDocument();
  advance(1);
  expect(words("Next wait")).toBeVisible();
  advance(100);
  expect(screen.getByRole("status")).toHaveTextContent("Next wait");
});

it("shows the provider logo and its message immediately in the held area", () => {
  render(
    <LoadingContent
      message="Signing in with Google..."
      icon={<img alt="Google" src="/google.svg" />}
    />,
  );
  const message = words("Signing in with Google...");
  expect(message).toBeVisible();
  expect(screen.getByRole("img", { name: "Google" })).toBeVisible();
  // eslint-disable-next-line testing-library/no-node-access
  const area = message?.parentElement?.parentElement?.parentElement;
  if (!area) throw new Error("Expected the provider's held area");
  expect(getComputedStyle(area).minHeight).toBe(`${window.innerHeight}px`);
});

it.each(["spinner", "provider logo"])(
  "stands at the top once while loading areas with a %s hand over",
  async (kind) => {
    measuredCollectionGeometry();
    const icon = kind === "provider logo" ? <img alt="Google" /> : undefined;
    window.scrollTo(0, 500);
    const { rerender } = render(<LoadingContent key="code" icon={icon} />);
    expect(window.scrollY).toBe(0);

    window.scrollTo(0, 200);
    rerender(<LoadingContent key="content" icon={icon} />);
    advance(1000);
    expect(window.scrollY).toBe(200);

    rerender(<h1>Ready</h1>);
    await Promise.resolve();
    rerender(<LoadingContent key="again" icon={icon} />);
    expect(window.scrollY).toBe(0);
  },
);
