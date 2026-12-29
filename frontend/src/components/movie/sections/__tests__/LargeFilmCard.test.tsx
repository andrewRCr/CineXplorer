import { expectWaitingPicture } from "@tests/helpers/picture";
import { styleSystem } from "@tests/helpers/theme-styles";
import { Box } from "@chakra-ui/react";
import { escapeRegExp } from "lodash";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { act, render, screen, within } from "@tests/helpers/test-renderer";
import { LargeFilmCard } from "@/components/movie/sections/LargeFilmCard";
import {
  createMockMovieListItem,
  createMockUserMovieData,
} from "@tests/mocks/movieData";

let panelWidth: number;

beforeEach(() => {
  panelWidth = 390;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const width =
        this.tagName === "SPAN"
          ? (this.textContent?.length ?? 0) * 7
          : panelWidth;
      return DOMRect.fromRect({ width });
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("places the card's still by the film's aim before it loads", () => {
  const width = 390;
  const height = 260;
  const aim = { x: 0.5, y: 0.5, aspect: 2 };
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({ backdrop_aim: aim })}
    />,
    { system: styleSystem },
  );

  const image = screen.getByAltText("");
  const box = expectWaitingPicture(image, "layer-01");
  expect(box).toHaveStyle({ position: "absolute" });
  box.style.width = `${width}px`;
  box.style.height = `${height}px`;

  const scaledWidth = height * aim.aspect;
  const left = Math.max(
    width - scaledWidth,
    Math.min(0, width / 2 - aim.x * scaledWidth),
  );
  expect(getComputedStyle(image).objectPosition).toBe(`${left}px 0px`);
});

it("keeps the card's default crop without an aim", () => {
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({ backdrop_aim: null })}
    />,
  );
  expect(getComputedStyle(screen.getByAltText("")).objectPosition).toBe(
    "50% 28%",
  );
});

it.each([
  { nextUp: true, label: "Next up" },
  { nextUp: false, label: "Latest addition" },
])("shows one link and the $label panel", ({ nextUp, label }) => {
  const title = "Lawrence of Arabia";
  render(
    <>
      <Box data-testid="foreground" color="foreground" />
      <Box data-testid="on-muted" color="on-muted" />
      <LargeFilmCard
        artworkPath="/still.jpg"
        onArtworkError={() => {}}
        film={createMockMovieListItem({
          tmdb_id: 947,
          title,
          release_date: "1962-12-11",
          backdrop_path: "/still.jpg",
          runtime: 222,
          genre_ids: [18, 12],
          user_movie_data: createMockUserMovieData({
            tmdb_id: 947,
            user_on_watchlist: true,
            user_next_up: nextUp,
          }),
        })}
      />
    </>,
  );

  const link = screen.getByRole("link", {
    name: new RegExp(`(?:^|\\s)${escapeRegExp(title)}(?:\\s|$)`),
  });
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(link).toHaveAttribute("href", "/movie/947?from=home");
  expect(within(link).queryByRole("img")).not.toBeInTheDocument();
  expect(within(link).queryByRole("button")).not.toBeInTheDocument();

  const heading = within(link).getByRole("heading", { level: 3, name: title });
  const tag = within(link).getByText(label);
  const facts = within(link).getByText("1962 · 222 min · Drama · Adventure");
  for (const [before, after] of [
    [tag, heading],
    [heading, facts],
  ] as const) {
    expect(before.compareDocumentPosition(after)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  }
  for (const [token, elements] of [
    ["foreground", [heading]],
    ["on-muted", [tag, facts]],
  ] as const) {
    const color = getComputedStyle(screen.getByTestId(token)).color;
    expect(color).toMatch(/^rgba?\(/);
    for (const element of elements) {
      expect(getComputedStyle(element).color).toBe(color);
    }
  }
});

it("leaves the overview out of the panel and the link name", () => {
  const overview = "An officer crosses the desert.";
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({ overview })}
    />,
  );
  expect(screen.queryByText(overview)).not.toBeInTheDocument();
  expect(screen.getByRole("link")).not.toHaveAccessibleName(
    new RegExp(escapeRegExp(overview)),
  );
});

it("shows the year, runtime and first two genres in film order", () => {
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({ genre_ids: [18, 12, 28] })}
    />,
  );
  expect(screen.getByText("2024 · 120 min · Drama · Adventure")).toBeVisible();
  expect(screen.getByRole("link")).not.toHaveAccessibleName(/Action/);
});

it("joins the available facts without gaps for missing facts", () => {
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({
        backdrop_path: "/still.jpg",
        runtime: null,
        genre_ids: [9999, 18, 12, 28],
        overview: null,
      })}
    />,
  );
  expect(screen.getByText("2024 · Drama · Adventure")).toBeVisible();
});

it("leaves out the facts line when the first genre is too wide and there are no other facts", () => {
  panelWidth = 90;
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({
        title: "Up",
        release_date: null,
        runtime: null,
        genre_ids: [878, 10752],
        overview: null,
      })}
    />,
  );
  expect(screen.queryByText(/Science Fiction|War/)).not.toBeInTheDocument();
  expect(screen.getByRole("link")).not.toHaveAccessibleName(
    /Science Fiction|War/,
  );
});

it("names the link with the whole of a title too long for the panel", () => {
  const title = "The story of a journey beyond the mountains and back "
    .repeat(4)
    .trim();
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({ title, backdrop_path: "/still.jpg" })}
    />,
  );
  expect(screen.getByRole("link")).toHaveAccessibleName(
    new RegExp(`(?:^|\\s)${escapeRegExp(title)}(?:\\s|$)`),
  );
  expect(screen.getByRole("heading", { name: title })).toHaveTextContent(title);
});

it.each([
  { gained: false, width: "348px" },
  { gained: true, width: "" },
])(
  "narrows the wide panel to its title unless that adds a line (gained: $gained)",
  ({ gained, width }) => {
    const style = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation(
      (element, pseudo) => {
        const computed = style(element, pseudo);
        // eslint-disable-next-line testing-library/no-node-access -- only the panel takes the wide layout's values
        if (!(element instanceof HTMLElement && element.querySelector("h3"))) {
          return computed;
        }
        // the wide layout's limit and padding, which jsdom's media queries don't apply
        const wide: Record<string, string> = {
          maxWidth: "500px",
          paddingLeft: "24px",
          paddingRight: "24px",
        };
        return new Proxy(computed, {
          get: (target, key) =>
            typeof key === "string" && key in wide
              ? wide[key]
              : Reflect.get(target, key, target),
        });
      },
    );
    const rects = Range.prototype.getClientRects;
    Range.prototype.getClientRects = function (this: Range) {
      // eslint-disable-next-line testing-library/no-node-access -- the title's lines depend on the panel's width
      const panel = this.startContainer.parentElement?.closest("a > div");
      const narrowed =
        panel instanceof HTMLElement &&
        panel.style.getPropertyValue("--film-panel-width") !== "";
      const widths = narrowed && gained ? [200, 200, 100] : [300, 220];
      const lines = widths.map((lineWidth, index) =>
        DOMRect.fromRect({ y: index * 38, width: lineWidth, height: 38 }),
      );
      return Object.assign(lines, {
        item(index: number) {
          return lines[index] ?? null;
        },
      });
    };
    try {
      render(
        <LargeFilmCard
          artworkPath="/still.jpg"
          onArtworkError={() => {}}
          film={createMockMovieListItem({
            title: "A title on two lines",
            backdrop_path: "/still.jpg",
          })}
        />,
      );
      // eslint-disable-next-line testing-library/no-node-access -- the panel has no role of its own
      const panel = screen.getByRole("heading").closest("a > div");
      if (!(panel instanceof HTMLElement))
        throw new Error("Expected the panel");
      expect(panel.style.getPropertyValue("--film-panel-width")).toBe(width);
    } finally {
      Range.prototype.getClientRects = rects;
    }
  },
);

it("refits its facts when the panel narrows while the card keeps its width", () => {
  const observers: {
    callback: ResizeObserverCallback;
    observer: ResizeObserver;
  }[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        observers.push({ callback, observer: this });
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  // the card keeps one width while its panel changes, as when the wide layout begins
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(
    function (this: HTMLElement) {
      if (this.tagName === "SPAN")
        return DOMRect.fromRect({ width: (this.textContent?.length ?? 0) * 7 });
      return DOMRect.fromRect({
        width: this.tagName === "A" ? 960 : panelWidth,
      });
    },
  );
  render(
    <LargeFilmCard
      artworkPath="/still.jpg"
      onArtworkError={() => {}}
      film={createMockMovieListItem({
        release_date: "1962-12-11",
        runtime: 222,
        genre_ids: [18, 12],
      })}
    />,
  );
  expect(screen.getByText("1962 · 222 min · Drama · Adventure")).toBeVisible();

  panelWidth = 120;
  act(() => {
    for (const { callback, observer } of observers) callback([], observer);
  });
  expect(screen.getByText("1962 · 222 min")).toBeVisible();
});
