/** SortDropdown rendering and selection tests */
import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import SortDropdown from "@/components/movie/browse/SortDropdown";
import { createMockBrowseParams } from "@tests/mocks/browseParams";

const ignoreChange = () => {};

describe("SortDropdown", () => {
  describe("Basic Rendering", () => {
    it("renders sort dropdown with label", () => {
      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams()}
          onSortChange={ignoreChange}
        />,
      );

      expect(screen.getByRole("combobox", { name: "Sort by" })).toBeVisible();
    });

    it("displays current sort value in trigger", () => {
      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ sortBy: "vote_average.desc" })}
          onSortChange={ignoreChange}
        />,
      );

      // check the combobox trigger displays the selected value
      const trigger = screen.getByRole("combobox", { name: "Sort by" });
      expect(trigger).toHaveTextContent("Highest Rated");
    });

    it("displays default sort (Most Popular) in trigger", () => {
      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ sortBy: "popularity.desc" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });
      expect(trigger).toHaveTextContent("Most Popular");
    });
  });

  describe("Sort Selection", () => {
    it("displays the selected sort", async () => {
      const user = userEvent.setup();

      function SortControl() {
        const [browseParams, setBrowseParams] = useState(
          createMockBrowseParams,
        );
        return (
          <SortDropdown
            compact
            browseParams={browseParams}
            onSortChange={(sortBy) =>
              setBrowseParams((current) => ({ ...current, sortBy }))
            }
          />
        );
      }

      render(<SortControl />);
      const trigger = screen.getByRole("combobox", { name: "Sort by" });
      await user.click(trigger);
      await user.click(await screen.findByRole("option", { name: "Newest" }));

      expect(trigger).toHaveTextContent("Newest");
    });

    it("shows all 5 sort options when language is Latin-script", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "en" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // should have all 5 options (use getAllByRole to count option elements)
      const options = screen.getAllByRole("option");
      expect(options).toHaveLength(5);

      // verify alphabetical sort exists
      expect(
        screen.getByRole("option", { name: "Alphabetical" }),
      ).toBeInTheDocument();
    });
  });

  describe("Upcoming Page - Highest Rated Disabled", () => {
    it("disables Highest Rated option for upcoming pageSource", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams()}
          onSortChange={ignoreChange}
          pageSource="upcoming"
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // highest Rated should be in italics (disabled styling)
      const highestRatedOption = screen.getByText("Highest Rated");
      expect(highestRatedOption).toHaveStyle({ fontStyle: "italic" });
    });

    it("does NOT disable Highest Rated for other page sources", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams()}
          onSortChange={ignoreChange}
          pageSource="popular"
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // highest Rated should NOT be in italics
      const highestRatedOption = screen.getByText("Highest Rated");
      expect(highestRatedOption).not.toHaveStyle({ fontStyle: "italic" });
    });
  });

  describe("Conditional Title Sorts Based on Language", () => {
    it("hides title sorts when language is empty (All Languages)", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // should have only 4 options (no title sorts)
      const options = screen.getAllByRole("option");
      expect(options).toHaveLength(4);

      // title sort should NOT be present
      expect(
        screen.queryByRole("option", { name: "Alphabetical" }),
      ).not.toBeInTheDocument();
    });

    it("hides title sorts for non-Latin languages (Japanese)", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "ja" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // title sort should NOT be present
      expect(screen.queryByText("Alphabetical")).not.toBeInTheDocument();
    });

    it("hides title sort for non-Latin languages (Korean)", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "ko" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // title sort should NOT be present
      expect(screen.queryByText("Alphabetical")).not.toBeInTheDocument();
    });

    it("shows title sort for Latin languages (English)", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "en" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // title sort SHOULD be present
      expect(screen.getByText("Alphabetical")).toBeInTheDocument();
    });

    it("shows title sort for Latin languages (French)", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "fr" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // title sort SHOULD be present
      expect(screen.getByText("Alphabetical")).toBeInTheDocument();
    });

    it("shows title sort for Latin languages (Spanish)", async () => {
      const user = userEvent.setup();

      render(
        <SortDropdown
          compact
          browseParams={createMockBrowseParams({ language: "es" })}
          onSortChange={ignoreChange}
        />,
      );

      const trigger = screen.getByRole("combobox", { name: "Sort by" });

      await user.click(trigger);
      await screen.findByRole("listbox");

      // title sort SHOULD be present
      expect(screen.getByText("Alphabetical")).toBeInTheDocument();
    });
  });
});
