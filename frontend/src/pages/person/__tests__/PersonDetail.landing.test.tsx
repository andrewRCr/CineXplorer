import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import type { BackState, StepPlace } from "@/components/navigation/backSteps";
import { apiBaseUrl } from "@/config/baseUrls";
import PersonDetail from "@/pages/person/PersonDetail";
import type { PersonDetail as PersonRecord } from "@/types/movie";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { measuredCollectionGeometry } from "@tests/helpers/measuredCollectionGeometry";
import { rowOffsetsAtFocus } from "@tests/helpers/rowOffsetsAtFocus";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import { mockViewport } from "@tests/helpers/viewport";
import { createMockMovieListItem } from "@tests/mocks/movieData";
import { person } from "@tests/mocks/personData";
import { server } from "@tests/mocks/server";

const films: PersonRecord["films"] = Array.from(
  { length: 200 },
  (_, index) => ({
    ...createMockMovieListItem({
      tmdb_id: index + 1,
      title: `Film ${index + 1}`,
    }),
    roles: ["director"],
    characters: [],
    released: true,
  }),
);
const profile = {
  ...person,
  films,
  roles: ["director"],
} satisfies PersonRecord;
const gridTop = 600;
const savedTop = 110;
const steps: BackState["steps"] = [
  {
    address: "/movie/210",
    name: "Low Tide",
    link: { place: "cast", id: person.id },
    top: 170,
  },
];

function show(place: StepPlace, id: number) {
  const state: BackState = {
    steps,
    landing: { link: { place, id }, top: savedTop },
  };
  renderWithRoute(
    "/person/:id",
    <AuthContextProvider>
      <PersonDetail />
    </AuthContextProvider>,
    {
      initialEntries: [{ pathname: `/person/${person.id}`, state }],
      reactStrictMode: true,
    },
  );
}

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
  mockViewport(390, 400, true);
  vi.stubGlobal("innerHeight", 400);
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("pageYOffset", 0);
  // jsdom gives the page no height, so nothing could have scrolled it
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
    20_000,
  );
  const geometry = measuredCollectionGeometry();
  geometry.resizePageAboveGrid(gridTop);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(374);

  // a poster's height and the grid row's transform give its window bounds
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      let top = gridTop - window.scrollY;
      if (
        this instanceof HTMLAnchorElement &&
        this.dataset.stepPlace === "films"
      ) {
        /* eslint-disable testing-library/no-node-access -- the row supplies the poster position */
        for (
          let parent = this.parentElement;
          parent;
          parent = parent.parentElement
        ) {
          const shift = /translateY\(([\d.]+)px\)/.exec(
            getComputedStyle(parent).transform,
          );
          if (shift) {
            top += Number(shift[1]);
            break;
          }
        }
        /* eslint-enable testing-library/no-node-access */
        return new DOMRect(0, top, 179, 268.5);
      }
      return new DOMRect(0, top, 374, 0);
    },
  );
  server.use(
    http.get(`${apiBaseUrl}/people/${person.id}`, () =>
      HttpResponse.json(profile),
    ),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  { place: "films", scenario: "the film's own grid link" },
  {
    place: "known-for",
    scenario: "a grid link after its poster-row link is gone",
  },
] as const)(
  "draws and focuses $scenario in the last row out of 200 films",
  async ({ place }) => {
    window.scrollTo(0, 1200);
    show(place, 199);
    expect(window.scrollY).toBe(0);

    const grid = within(await screen.findByRole("region", { name: "Films" }));
    const poster = await grid.findByRole("link", { name: "Film 199" });
    await waitFor(() => expect(poster).toHaveFocus());
    expect(poster.getBoundingClientRect().top).toBe(savedTop);
    expect(
      grid.queryByRole("link", { name: "Film 1" }),
    ).not.toBeInTheDocument();
    expect(grid.getAllByRole("article").length).toBeLessThan(40);
  },
);

it("keeps the visitor's place while the focused loading link hands focus to the page", async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(`${apiBaseUrl}/people/${person.id}`, async () => {
      await held;
      return HttpResponse.json(profile);
    }),
  );
  window.scrollTo(0, 1200);
  show("films", 199);
  expect(window.scrollY).toBe(0);
  await userEvent.setup().tab();
  expect(screen.getByRole("link", { name: "Back to Low Tide" })).toHaveFocus();
  window.scrollTo(0, 350);

  release();
  await screen.findByRole("heading", { name: person.name, level: 1 });
  await act(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  });

  expect(screen.getByRole("link", { name: "Back to Low Tide" })).toHaveFocus();
  expect(window.scrollY).toBe(350);
});

it.each([
  { lines: 5, clipped: true },
  { lines: 4, clipped: false },
])(
  "lands on a biography title when the text has $lines lines",
  async ({ lines, clipped }) => {
    const biography =
      "She directed Film 1 (2024). The story follows a lighthouse keeper.";
    server.use(
      http.get(`${apiBaseUrl}/people/${person.id}`, () =>
        HttpResponse.json({ ...profile, biography }),
      ),
    );
    const lineHeight = 24;
    const readStyle = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation(
      (element, pseudo) => {
        const style = readStyle(element, pseudo);
        Object.defineProperty(style, "lineHeight", {
          value: `${lineHeight}px`,
        });
        return style;
      },
    );
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(
      lines * lineHeight,
    );
    show("biography", 1);

    if (clipped) {
      expect(
        await screen.findByRole("button", { name: "Show less" }),
      ).toHaveAttribute("aria-expanded", "true");
    }
    const text = await screen.findByText(/^She directed/);
    const title = within(text).getByRole("link", { name: "Film 1" });
    await waitFor(() => expect(title).toHaveFocus());
    expect(title.getBoundingClientRect().top).toBe(savedTop);
    expect(text).toHaveTextContent(biography);

    if (clipped) {
      await userEvent
        .setup()
        .click(screen.getByRole("button", { name: "Show less" }));
      expect(within(text).queryByRole("link")).not.toBeInTheDocument();
    } else {
      expect(
        screen.queryByRole("button", { name: /Read more|Show less/ }),
      ).not.toBeInTheDocument();
    }
  },
);

it("brings a film beyond the first view of the poster row wholly into view at once", async () => {
  server.use(
    http.get(`${apiBaseUrl}/people/${person.id}`, () =>
      HttpResponse.json({
        ...profile,
        known_for: films.slice(0, 10).map((film) => film.tmdb_id),
      }),
    ),
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(374);
  vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function (
    this: HTMLElement,
    options?: number | ScrollToOptions,
  ) {
    if (typeof options !== "object") return;
    const move = () => {
      this.scrollLeft = options.left ?? 0;
    };
    // an animated scroll is still under way when the call returns
    if (options.behavior === "instant") move();
    else setTimeout(move, 100);
  });
  const offsets = rowOffsetsAtFocus();
  show("known-for", 8);

  const row = within(await screen.findByRole("region", { name: "Known for" }));
  const poster = row.getByRole("link", { name: "Film 8" });
  await waitFor(() => expect(poster).toHaveFocus());
  const list = row.getByRole("list");
  const cardWidth = Number.parseFloat(
    list.style.getPropertyValue("--poster-card-width"),
  );
  const left = 7 * (cardWidth + 16);
  expect(cardWidth).toBeGreaterThan(0);
  expect(offsets).toHaveLength(1);
  const [offset = 0] = offsets;
  expect(offset).toBeLessThanOrEqual(left);
  expect(offset + list.clientWidth).toBeGreaterThanOrEqual(left + cardWidth);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
  expect(list.scrollLeft).toBe(offset);
});
