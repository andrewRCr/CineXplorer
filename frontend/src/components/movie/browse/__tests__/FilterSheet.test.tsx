import { useRef, useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TestProviders } from "@tests/helpers/test-providers";
import { useMovieCollectionState } from "@/hooks/movie/useMovieCollectionState";
import { catalogWindow } from "@/utilities/catalogWindow";
import { pageFilters } from "@/utilities/filterValues";
import FilterSheet from "@/components/movie/browse/FilterSheet";

function ExploreFilters() {
  const releaseWindow = catalogWindow(useLocation().pathname);
  const { browseParams, onBrowseParamsChange } = useMovieCollectionState({
    releaseWindow,
  });
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={openerRef} onClick={() => setOpen(true)}>
        Filters
      </button>
      <FilterSheet
        filters={pageFilters(releaseWindow)}
        browseParams={browseParams}
        onChange={onBrowseParamsChange}
        open={open}
        onClose={() => setOpen(false)}
        openerRef={openerRef}
        buttonWords="Show films"
      />
    </>
  );
}

async function openSheet(address = "/browse") {
  const user = userEvent.setup();
  const router = createMemoryRouter(
    [{ path: "*", element: <ExploreFilters /> }],
    {
      initialEntries: [address],
    },
  );
  render(
    <TestProviders>
      <RouterProvider router={router} />
    </TestProviders>,
  );
  const opener = screen.getByRole("button", { name: "Filters" });
  await user.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Filters" });
  await waitFor(() =>
    expect(
      within(dialog).getByRole("button", { name: /^Genre / }),
    ).toHaveFocus(),
  );
  return {
    user,
    opener,
    dialog,
    address: () => new URLSearchParams(router.state.location.search),
  };
}

const filterNames = ["Genre", "Year", "Rating", "Certification", "Language"];

describe("FilterSheet", () => {
  beforeEach(() => {
    // jsdom skips layout, but the drawer's focus trap needs boxes for rendered controls
    const clientRects = HTMLElement.prototype.getClientRects;
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
      function (this: HTMLElement) {
        // eslint-disable-next-line testing-library/no-node-access -- limit the layout shim to visible dialog content
        if (!this.closest('[role="dialog"]') || this.closest("[hidden]")) {
          return clientRects.call(this);
        }
        const rect = new DOMRect(0, 0, 100, 24);
        return Object.assign([rect], {
          item: (index: number) => (index === 0 ? rect : null),
        });
      },
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it("opens with every row closed, focuses the first, and expands one row at a time", async () => {
    const { dialog, user } = await openSheet();
    const sheet = within(dialog);
    expect(dialog).toHaveAttribute("aria-modal", "true");
    for (const filter of filterNames) {
      expect(
        sheet.getByRole("button", { name: `${filter} Any`, expanded: false }),
      ).toBeVisible();
    }
    expect(sheet.getByRole("button", { name: "Clear all" })).toBeVisible();
    const genre = sheet.getByRole("button", { name: "Genre Any" });

    await user.keyboard("{Enter}");
    expect(genre).toHaveAttribute("aria-expanded", "true");
    expect(sheet.getByRole("group", { name: "Genre" })).toBeVisible();
    const year = sheet.getByRole("button", { name: "Year Any" });
    await user.click(year);
    await waitFor(() => {
      expect(genre).toHaveAttribute("aria-expanded", "false");
      expect(sheet.queryByRole("group", { name: "Genre" })).toBeNull();
    });
    expect(sheet.getByRole("group", { name: "Year" })).toBeVisible();
    expect(year).toHaveAttribute("aria-expanded", "true");

    await user.click(year);
    await waitFor(() => {
      expect(year).toHaveAttribute("aria-expanded", "false");
      expect(sheet.queryByRole("group", { name: "Year" })).toBeNull();
    });
  });

  it.each([
    ["genres=53,878", "Genre Science Fiction, Thriller"],
    ["genres=53,878,28,35", "Genre Action, Comedy, Science Fiction, Thriller"],
    ["minYear=2005&maxYear=2005", "Year 2005"],
    ["minYear=1990&maxYear=1999", "Year 1990s"],
    ["minYear=2025", "Year Since 2025"],
    ["maxYear=2025", "Year Through 2025"],
    ["minYear=1990&maxYear=2005", "Year 1990–2005"],
    ["minRating=7", "Rating 7+"],
    ["maxRating=5", "Rating Up to 5"],
    ["minRating=5&maxRating=7", "Rating 5–7"],
    ["minRating=7&maxRating=7", "Rating 7"],
    ["minRating=7.3", "Rating 7.3+"],
    ["certifications=PG-13,NC-17", "Certification PG-13, NC-17"],
    ["certifications=R,PG-13,G,PG", "Certification G, PG, PG-13, R"],
    ["language=da", "Language Danish"],
  ])("shows the full value from %s as %s", async (query, name) => {
    const { dialog } = await openSheet(`/browse?${query}`);
    const sheet = within(dialog);
    expect(sheet.getByRole("button", { name, expanded: false })).toBeVisible();
  });

  it("updates the rows and address as choices are pressed", async () => {
    const { dialog, user, address } = await openSheet();
    const sheet = within(dialog);
    await user.click(sheet.getByRole("button", { name: "Genre Any" }));
    const genres = within(sheet.getByRole("group", { name: "Genre" }));
    await user.click(genres.getByRole("checkbox", { name: "Science Fiction" }));
    expect(
      await sheet.findByRole("button", {
        name: "Genre Science Fiction",
        expanded: true,
      }),
    ).toBeVisible();
    expect(address().get("genres")).toBe("878");
    await user.click(genres.getByRole("checkbox", { name: "Thriller" }));
    expect(
      await sheet.findByRole("button", {
        name: "Genre Science Fiction, Thriller",
        expanded: true,
      }),
    ).toBeVisible();
    expect(address().get("genres")).toBe("878,53");

    await user.click(sheet.getByRole("button", { name: "Year Any" }));
    await user.click(sheet.getByRole("button", { name: "1990s" }));
    expect(
      await sheet.findByRole("button", { name: "Year 1990s", expanded: true }),
    ).toBeVisible();
    expect(address().get("minYear")).toBe("1990");
    expect(address().get("maxYear")).toBe("1999");

    await user.click(sheet.getByRole("button", { name: "Rating Any" }));
    await user.click(sheet.getByRole("button", { name: "7+" }));
    expect(
      await sheet.findByRole("button", { name: "Rating 7+", expanded: true }),
    ).toBeVisible();
    expect(address().get("minRating")).toBe("7");

    await user.click(sheet.getByRole("button", { name: "Certification Any" }));
    await user.click(sheet.getByRole("checkbox", { name: "PG-13" }));
    expect(
      await sheet.findByRole("button", {
        name: "Certification PG-13",
        expanded: true,
      }),
    ).toBeVisible();
    expect(address().get("certifications")).toBe("PG-13");

    await user.click(sheet.getByRole("button", { name: "Language Any" }));
    await user.click(sheet.getByRole("button", { name: "Danish" }));
    expect(
      await sheet.findByRole("button", {
        name: "Language Danish",
        expanded: true,
      }),
    ).toBeVisible();
    expect(address().get("language")).toBe("da");
  });

  it.each([
    ["release_date.desc", "release_date.desc"],
    ["original_title.asc", null],
  ])(
    "clears the five filters and handles the %s sort",
    async (sort, remainingSort) => {
      const { dialog, user, address } = await openSheet(
        `/browse?genres=878&minYear=1990&maxYear=1999&minRating=7&maxRating=8&certifications=PG-13&language=en&sortBy=${sort}`,
      );
      const sheet = within(dialog);
      expect(address().get("sortBy")).toBe(sort);
      const clear = sheet.getByRole("button", { name: "Clear all" });
      await user.click(clear);
      for (const filter of filterNames) {
        expect(
          sheet.getByRole("button", { name: `${filter} Any` }),
        ).toBeVisible();
      }
      expect([...address().keys()]).toEqual(remainingSort ? ["sortBy"] : []);
      expect(address().get("sortBy")).toBe(remainingSort);
      expect(clear).toHaveFocus();
    },
  );

  it.each(["Show films", "Close", "Escape", "outside"])(
    "closes through %s, keeps the choices, and restores focus",
    async (dismiss) => {
      const { dialog, user, opener, address } = await openSheet(
        "/browse?minYear=1990&maxYear=1999&minRating=7&certifications=PG-13&language=en",
      );
      const sheet = within(dialog);
      await user.click(sheet.getByRole("button", { name: "Genre Any" }));
      const action = sheet.getByRole("checkbox", { name: "Action" });
      await user.click(action);
      expect(action).toBeChecked();
      expect(address().get("genres")).toBe("28");
      const selected = address().toString();

      if (dismiss === "Escape") await user.keyboard("{Escape}");
      else if (dismiss === "outside")
        await user.click(document.documentElement);
      else await user.click(sheet.getByRole("button", { name: dismiss }));

      await waitFor(() =>
        expect(screen.queryByRole("dialog", { name: "Filters" })).toBeNull(),
      );
      await waitFor(() => expect(opener).toHaveFocus());
      expect(address().toString()).toBe(selected);

      await user.click(opener);
      const reopened = within(screen.getByRole("dialog", { name: "Filters" }));
      expect(
        reopened.getByRole("button", { name: "Genre Action", expanded: false }),
      ).toBeVisible();
    },
  );

  it.each(["now-playing", "upcoming"])(
    "leaves out Year on %s",
    async (page) => {
      const { dialog } = await openSheet(`/browse/${page}?minYear=2025`);
      const sheet = within(dialog);
      expect(sheet.getByRole("button", { name: "Genre Any" })).toBeVisible();
      expect(sheet.queryByRole("button", { name: /^Year\b/ })).toBeNull();
    },
  );

  it("keeps the range list in the sheet and closes only that list with Escape", async () => {
    const { dialog, user, address } = await openSheet();
    const sheet = within(dialog);
    await user.click(sheet.getByRole("button", { name: "Year Any" }));
    const from = sheet.getByRole("combobox", { name: "From year" });
    await user.click(from);
    const list = await sheet.findByRole("listbox", { name: "From year" });
    await waitFor(() => expect(list).toHaveFocus());
    await user.click(within(list).getByRole("option", { name: "2005" }));
    expect(
      await sheet.findByRole("button", { name: "Year Since 2005" }),
    ).toBeVisible();
    expect(address().get("minYear")).toBe("2005");

    const to = sheet.getByRole("combobox", { name: "To year" });
    await user.click(to);
    const toList = await sheet.findByRole("listbox", { name: "To year" });
    await waitFor(() => expect(toList).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(sheet.queryByRole("listbox")).toBeNull());
    await waitFor(() => expect(to).toHaveFocus());
    expect(
      await sheet.findByRole("button", {
        name: "Year Since 2005",
        expanded: true,
      }),
    ).toBeVisible();
  });
});
