import {
  act,
  render,
  screen,
  waitFor,
  within,
} from "@tests/helpers/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { mockViewport } from "@tests/helpers/viewport";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import { ShellProvider } from "@/components/layout/shell/ShellProvider";
import BrowseControlsSection from "@/components/movie/collection/BrowseControlsSection";

const renderRow = (active = false) =>
  render(
    <ShellProvider>
      <BrowseControlsSection
        showControls
        browseParams={
          active
            ? {
                ...DEFAULT_BROWSE_PARAMS,
                genres: [28],
                sortBy: "release_date.desc",
              }
            : DEFAULT_BROWSE_PARAMS
        }
        onBrowseParamsChange={() => {}}
      />
      <button>Outside filters</button>
    </ShellProvider>,
  );

const row = () => screen.getByTestId("collapsible-sub-nav");
const visibleRow = () =>
  screen.queryByRole("navigation", { name: "Film filters" });
const sort = () => screen.getByRole("combobox", { name: "Sort by" });
const outside = () => screen.getByRole("button", { name: "Outside filters" });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("once the page is past the filter row's threshold", () => {
  /** move the page as one scrolled frame, as a browser reports it */
  async function scrollTo(y: number) {
    vi.stubGlobal("scrollY", y);
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
  }

  /** jsdom takes all focus for the keyboard's. from here none is, as for a control the mouse focused */
  function withoutKeyboardFocus() {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (
      this: Element,
      selector,
    ) {
      return selector !== ":focus-visible" && matches.call(this, selector);
    });
  }

  beforeEach(() => {
    mockViewport(1280, 844);
    vi.stubGlobal("scrollY", 0);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      5000,
    );
  });

  it.each([
    { width: 1280, name: "Genre", form: "wide" },
    { width: 800, name: "Filters", form: "tablet" },
  ])(
    "keeps the $form bar in view for an open pop-up",
    async ({ width, name }) => {
      mockViewport(width, 844);
      const user = userEvent.setup();
      renderRow();
      await user.click(screen.getByRole("button", { name }));
      const popup = await screen.findByRole("dialog", { name });
      const first = within(popup).getByRole("button", {
        name: name === "Genre" ? "Any" : "Genre Any",
      });
      await waitFor(() => expect(first).toHaveFocus());
      // a pop-up keeps its bar even when the page itself has no focused control
      act(() => first.blur());
      await scrollTo(400);
      expect(visibleRow()).toBeInTheDocument();
      expect(popup).toBeVisible();
    },
  );

  it.each([
    { width: 1280, name: "Genre", form: "wide" },
    { width: 800, name: "Filters", form: "tablet" },
  ])(
    "brings back the $form bar for a press delivered as it folds",
    async ({ width, name }) => {
      mockViewport(width, 844);
      withoutKeyboardFocus();
      const user = userEvent.setup();
      renderRow();
      const button = screen.getByRole("button", { name });
      await user.pointer({ target: button, keys: "[MouseLeft>]" });
      act(() => button.blur());
      await scrollTo(400);
      expect(visibleRow()).not.toBeInTheDocument();
      await user.pointer({ target: button, keys: "[/MouseLeft]" });
      await waitFor(() => expect(visibleRow()).toBeInTheDocument());
      expect(screen.getByRole("dialog", { name })).toBeVisible();
    },
  );

  it("keeps the tablet bar while keyboard focus stays in it", async () => {
    mockViewport(800, 844);
    const user = userEvent.setup();
    renderRow();
    await user.tab();
    expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus();
    await user.tab();
    expect(sort()).toHaveFocus();
    await scrollTo(400);
    expect(visibleRow()).toBeInTheDocument();
    await user.click(outside());
    expect(outside()).toHaveFocus();
    await scrollTo(401);
    expect(visibleRow()).not.toBeInTheDocument();
  });

  it("keeps the row once a key follows a mouse choice, until the mouse makes the next one", async () => {
    // Firefox goes on calling this the mouse's focus, whatever keys follow
    withoutKeyboardFocus();
    const user = userEvent.setup();
    renderRow();
    const choose = async (name: string) => {
      await user.click(sort());
      await user.click(await screen.findByRole("option", { name }));
      await waitFor(() => expect(sort()).toHaveFocus());
    };
    await choose("Newest");
    await user.keyboard("{ArrowRight}");
    await scrollTo(400);
    expect(visibleRow()).toBeInTheDocument();
    expect(sort()).toHaveFocus();

    await choose("Oldest");
    await scrollTo(800);
    expect(visibleRow()).not.toBeInTheDocument();
  });

  it("keeps the row for 15px more after one of its lists closes", async () => {
    const user = userEvent.setup();
    renderRow();
    const sort = screen.getByRole("combobox", { name: "Sort by" });
    await user.click(sort);
    expect(sort).toHaveAttribute("aria-expanded", "true");
    await scrollTo(400);
    expect(row()).not.toHaveAttribute("inert");

    await user.click(sort);
    expect(sort).toHaveAttribute("aria-expanded", "false");
    // let the list finish returning focus before simulating mouse focus without a ring
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      sort.blur();
    });
    await scrollTo(414);
    expect(row()).not.toHaveAttribute("inert");
    await scrollTo(415);
    expect(row()).toHaveAttribute("inert");
  });

  it("lets the row go on the next move down after keyboard focus leaves it", async () => {
    const user = userEvent.setup();
    renderRow();
    for (const name of [
      "Genre",
      "Year",
      "Rating",
      "Certification",
      "Language",
    ]) {
      await user.tab();
      expect(screen.getByRole("button", { name })).toHaveFocus();
    }
    await user.tab();
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveFocus();
    await scrollTo(400);
    expect(row()).not.toHaveAttribute("inert");

    act(() => screen.getByRole("button", { name: "Outside filters" }).focus());
    await scrollTo(401);
    expect(row()).toHaveAttribute("inert");
  });
});

const forms = [
  {
    name: "phone",
    width: 800,
    height: 390,
    button: "Filters, 1 on",
    dialog: "Filters",
    first: "Genre Action",
  },
  {
    name: "tablet",
    width: 800,
    height: 844,
    button: "Filters, 1 on",
    dialog: "Filters",
    first: "Genre Action",
  },
  {
    name: "wide",
    width: 1280,
    height: 844,
    button: "Genre: Action",
    dialog: "Genre",
    first: "Any",
  },
];

describe.each(forms)("from the $name form", (from) => {
  beforeEach(() => {
    // jsdom has no layout boxes, which the sheet's focus trap uses to find controls
    const clientRects = HTMLElement.prototype.getClientRects;
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
      function (this: HTMLElement) {
        // eslint-disable-next-line testing-library/no-node-access -- supply boxes for visible dialog content
        if (!this.closest('[role="dialog"]') || this.closest("[hidden]"))
          return clientRects.call(this);
        const rect = new DOMRect(0, 0, 100, 24);
        return Object.assign([rect], {
          item: (index: number) => (index === 0 ? rect : null),
        });
      },
    );
  });

  if (from.name === "phone")
    it("keeps the sheet and its open row as the phone is turned", async () => {
      const viewport = mockViewport(390, 844);
      const user = userEvent.setup();
      renderRow(true);
      await user.click(screen.getByRole("button", { name: from.button }));
      const sheet = await screen.findByRole("dialog", { name: from.dialog });
      const row = within(sheet).getByRole("button", { name: from.first });
      await user.click(row);
      for (const [width, height] of [
        [844, 390],
        [390, 844],
      ] as const) {
        viewport.resize(width, height);
        expect(sheet).toBeVisible();
        expect(row).toHaveAttribute("aria-expanded", "true");
        expect(row).toHaveFocus();
      }
    });

  describe.each(forms.filter((form) => form !== from))(
    "to the $name form",
    (to) => {
      it.each(["filters", "sort", "outside"] as const)(
        "keeps the choices and puts focus in place from %s",
        async (at) => {
          const viewport = mockViewport(from.width, from.height);
          const user = userEvent.setup();
          renderRow(true);
          if (at === "filters") {
            await user.click(screen.getByRole("button", { name: from.button }));
            const dialog = await screen.findByRole("dialog", {
              name: from.dialog,
            });
            await waitFor(() =>
              expect(
                within(dialog).getByRole("button", {
                  name: from.first,
                }),
              ).toHaveFocus(),
            );
            if (from.name === "phone")
              expect(document.body).toHaveAttribute("data-scroll-lock");
          } else if (at === "sort") {
            await user.click(sort());
            const list = await screen.findByRole("listbox", {
              name: "Sort by",
            });
            await waitFor(() => expect(list).toHaveFocus());
          } else {
            await user.click(outside());
            expect(outside()).toHaveFocus();
          }

          viewport.resize(to.width, to.height);
          const trigger = screen.getByRole("button", { name: to.button });
          expect(trigger).toHaveAttribute("aria-expanded", "false");
          expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
          expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
          expect(document.body).not.toHaveAttribute("data-scroll-lock");
          expect(sort()).toHaveTextContent("Newest");
          expect(at === "outside" ? outside() : trigger).toHaveFocus();
        },
      );
    },
  );
});
