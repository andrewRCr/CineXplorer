import { useRef, useState } from "react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import type { BrowseParams, BrowseParamsChange } from "@/types/browseTypes";
import type { FilterName } from "@/utilities/filterValues";
import FilterChoices from "@/components/movie/browse/FilterChoices";

/** with `late`, presses change nothing drawn until "Draw" is pressed, as while a slow page is still drawing the first */
function Choices({
  filter,
  initial = {},
  late = false,
}: {
  filter: FilterName;
  initial?: Partial<BrowseParams>;
  late?: boolean;
}) {
  const [params, setParams] = useState({
    ...DEFAULT_BROWSE_PARAMS,
    ...initial,
  });
  const [changes, setChanges] = useState(0);
  const waiting = useRef<BrowseParamsChange[]>([]);
  const apply = (change: BrowseParamsChange) =>
    setParams((current) =>
      typeof change === "function"
        ? change(current)
        : { ...current, ...change },
    );

  return (
    <>
      <FilterChoices
        filter={filter}
        layout="room"
        browseParams={params}
        onChange={(change) => {
          if (late) waiting.current.push(change);
          else apply(change);
          setChanges((count) => count + 1);
        }}
      />
      {late && (
        <button onClick={() => waiting.current.splice(0).forEach(apply)}>
          Draw
        </button>
      )}
      <output aria-label="Changes applied">{changes}</output>
      <output aria-label="Chosen">
        {[...params.genres, ...params.certifications].join()}
      </output>
    </>
  );
}

const group = (name: string) => screen.getByRole("group", { name });
const changes = () => screen.getByRole("status", { name: "Changes applied" });

describe("FilterChoices", () => {
  it.each([
    ["genre", "Genre", ["Action", "Comedy", "Horror"], "28,35,27"],
    ["certification", "Certification", ["PG", "R"], "PG,R"],
  ] as const)(
    "keeps each %s pressed before the first is drawn",
    async (filter, name, choices, chosen) => {
      const user = userEvent.setup();
      render(<Choices filter={filter} late />);
      for (const choice of choices)
        await user.click(
          within(group(name)).getByRole("checkbox", { name: choice }),
        );
      await user.click(screen.getByRole("button", { name: "Draw" }));
      expect(screen.getByRole("status", { name: "Chosen" })).toHaveTextContent(
        chosen,
      );
    },
  );

  it("turns a quick pick on and off again before it is drawn", async () => {
    const user = userEvent.setup();
    render(<Choices filter="rating" late />);
    const pick = within(group("Rating")).getByRole("button", { name: "7+" });
    await user.dblClick(pick);
    await user.click(screen.getByRole("button", { name: "Draw" }));
    expect(pick).toHaveAttribute("aria-pressed", "false");
  });

  it.each([
    ["genre", "Genre", "Comedy", "35"],
    ["certification", "Certification", "PG", "PG"],
  ] as const)(
    "counts every press of a %s before the first is drawn",
    async (filter, name, choice, chosen) => {
      const user = userEvent.setup();
      render(<Choices filter={filter} late />);
      const box = within(group(name)).getByRole("checkbox", { name: choice });
      const draw = screen.getByRole("button", { name: "Draw" });
      const all = screen.getByRole("status", { name: "Chosen" });

      await user.dblClick(box);
      await user.click(draw);
      expect(box).not.toBeChecked();
      expect(all).toBeEmptyDOMElement();

      await user.tripleClick(box);
      await user.click(draw);
      expect(box).toBeChecked();
      expect(all).toHaveTextContent(chosen);
    },
  );

  it("adds and removes genres independently, and clears them with Any", async () => {
    const user = userEvent.setup();
    render(<Choices filter="genre" />);
    const genres = within(group("Genre"));
    const action = genres.getByRole("checkbox", { name: "Action" });
    const comedy = genres.getByRole("checkbox", { name: "Comedy" });
    const any = genres.getByRole("button", { name: "Any", pressed: true });

    await user.click(action);
    expect(action).toBeChecked();
    expect(any).toHaveAttribute("aria-pressed", "false");
    expect(changes()).toHaveTextContent(/^1$/);

    await user.click(comedy);
    expect(action).toBeChecked();
    expect(comedy).toBeChecked();
    expect(changes()).toHaveTextContent(/^2$/);

    await user.click(action);
    expect(action).not.toBeChecked();
    expect(comedy).toBeChecked();
    expect(changes()).toHaveTextContent(/^3$/);

    await user.click(any);
    expect(comedy).not.toBeChecked();
    expect(any).toHaveAttribute("aria-pressed", "true");
    expect(changes()).toHaveTextContent(/^4$/);

    await user.click(any);
    expect(changes()).toHaveTextContent(/^5$/);
  });

  it("keeps multiple certifications and shows the note only while NC-17 is on", async () => {
    const user = userEvent.setup();
    render(
      <Choices filter="certification" initial={{ certifications: ["PG"] }} />,
    );
    const certifications = within(group("Certification"));
    const pg = certifications.getByRole("checkbox", {
      name: "PG",
      checked: true,
    });
    const nc17 = certifications.getByRole("checkbox", {
      name: "NC-17",
      checked: false,
    });
    const note = "May include uncut/alternate re-releases";

    expect(certifications.queryByText(note)).not.toBeInTheDocument();
    await user.click(nc17);
    expect(nc17).toBeChecked();
    expect(pg).toBeChecked();
    expect(certifications.getByText(note)).toBeVisible();
    expect(changes()).toHaveTextContent(/^1$/);

    await user.click(nc17);
    expect(nc17).not.toBeChecked();
    expect(pg).toBeChecked();
    expect(certifications.queryByText(note)).not.toBeInTheDocument();
    expect(changes()).toHaveTextContent(/^2$/);
  });

  it("shows the note when NC-17 is already selected", () => {
    render(
      <Choices
        filter="certification"
        initial={{ certifications: ["NC-17"] }}
      />,
    );
    expect(
      within(group("Certification")).getByText(
        "May include uncut/alternate re-releases",
      ),
    ).toBeVisible();
  });

  it.each([
    {
      filter: "year" as const,
      name: "Year",
      initial: { minYear: "1993", maxYear: "1995" },
      pick: "1990s",
      from: "1990",
      to: "1999",
    },
    {
      filter: "rating" as const,
      name: "Rating",
      initial: { minRating: "6", maxRating: "8" },
      pick: "7+",
      from: "7",
      to: "Any",
    },
  ])(
    "replaces the whole $filter range and clears it on the next press",
    async ({ filter, name, initial, pick, from, to }) => {
      const user = userEvent.setup();
      render(<Choices filter={filter} initial={initial} />);
      const choices = within(group(name));
      const button = choices.getByRole("button", {
        name: pick,
        pressed: false,
      });
      const fromMenu = choices.getByRole("combobox", {
        name: `From ${filter}`,
      });
      const toMenu = choices.getByRole("combobox", { name: `To ${filter}` });

      await user.click(button);
      expect(button).toHaveAttribute("aria-pressed", "true");
      expect(fromMenu).toHaveTextContent(from);
      expect(toMenu).toHaveTextContent(to);
      expect(changes()).toHaveTextContent(/^1$/);

      await user.click(button);
      expect(button).toHaveAttribute("aria-pressed", "false");
      expect(fromMenu).toHaveTextContent("Any");
      expect(toMenu).toHaveTextContent("Any");
      expect(changes()).toHaveTextContent(/^2$/);
    },
  );

  it("changes just the chosen range end through its menu", async () => {
    const user = userEvent.setup();
    render(
      <Choices filter="year" initial={{ minYear: "1990", maxYear: "2000" }} />,
    );
    const years = within(group("Year"));
    const from = years.getByRole("combobox", { name: "From year" });
    const to = years.getByRole("combobox", { name: "To year" });

    await user.click(to);
    const list = await years.findByRole("listbox", { name: "To year" });
    await user.click(within(list).getByRole("option", { name: "1999" }));
    expect(from).toHaveTextContent("1990");
    expect(to).toHaveTextContent("1999");
    expect(
      years.getByRole("button", { name: "1990s", pressed: true }),
    ).toBeVisible();
    expect(changes()).toHaveTextContent(/^1$/);
  });

  it("replaces the selected language and clears it with Any", async () => {
    const user = userEvent.setup();
    render(<Choices filter="language" />);
    const languages = within(group("Language"));
    const any = languages.getByRole("button", { name: "Any", pressed: true });
    const english = languages.getByRole("button", {
      name: "English",
      pressed: false,
    });
    const french = languages.getByRole("button", {
      name: "French",
      pressed: false,
    });

    await user.click(english);
    expect(english).toHaveAttribute("aria-pressed", "true");
    expect(any).toHaveAttribute("aria-pressed", "false");
    expect(changes()).toHaveTextContent(/^1$/);

    await user.click(french);
    expect(english).toHaveAttribute("aria-pressed", "false");
    expect(french).toHaveAttribute("aria-pressed", "true");
    expect(changes()).toHaveTextContent(/^2$/);

    await user.click(any);
    expect(french).toHaveAttribute("aria-pressed", "false");
    expect(any).toHaveAttribute("aria-pressed", "true");
    expect(changes()).toHaveTextContent(/^3$/);
  });

  const currentYear = new Date().getFullYear();

  it.each([
    {
      filter: "genre" as const,
      name: "Genre",
      buttons: ["Any"],
      checkboxes: [
        "Action",
        "Adventure",
        "Animation",
        "Comedy",
        "Crime",
        "Documentary",
        "Drama",
        "Family",
        "Fantasy",
        "History",
        "Horror",
        "Music",
        "Mystery",
        "Romance",
        "Science Fiction",
        "Thriller",
        "TV Movie",
        "War",
        "Western",
      ],
    },
    {
      filter: "year" as const,
      name: "Year",
      buttons: [
        String(currentYear),
        String(currentYear - 1),
        "2020s",
        "2010s",
        "2000s",
        "1990s",
        "1980s",
        "1970s",
      ],
      menus: ["From year", "To year"],
    },
    {
      filter: "rating" as const,
      name: "Rating",
      buttons: ["5+", "6+", "7+", "8+", "9+"],
      menus: ["From rating", "To rating"],
    },
    {
      filter: "certification" as const,
      name: "Certification",
      checkboxes: ["NR", "G", "PG", "PG-13", "R", "NC-17"],
    },
    {
      filter: "language" as const,
      name: "Language",
      buttons: [
        "Any",
        "English",
        "French",
        "Spanish",
        "Japanese",
        "German",
        "Portuguese",
        "Chinese",
        "Italian",
        "Russian",
        "Korean",
        "Czech",
        "Arabic",
        "Dutch",
        "Swedish",
        "Hindi",
        "Turkish",
        "Polish",
        "Tagalog",
        "Cantonese",
        "Indonesian",
        "Danish",
        "Greek",
        "Persian",
      ],
    },
  ])(
    "tabs to every choice in $name",
    async ({ filter, name, buttons = [], checkboxes = [], menus = [] }) => {
      const user = userEvent.setup();
      render(<Choices filter={filter} />);
      const choices = within(group(name));
      const stops = [
        ...buttons.map((label) => choices.getByRole("button", { name: label })),
        ...checkboxes.map((label) =>
          choices.getByRole("checkbox", { name: label }),
        ),
        ...menus.map((label) => choices.getByRole("combobox", { name: label })),
      ];

      for (const stop of stops) {
        await user.tab();
        expect(stop).toHaveFocus();
      }
      await user.tab();
      expect(document.body).toHaveFocus();
    },
  );

  it.each([" ", "{Enter}"])(
    "presses a button by keyboard with %j",
    async (key) => {
      const user = userEvent.setup();
      render(<Choices filter="language" />);
      await user.tab();
      await user.tab();
      const languages = within(group("Language"));
      const english = languages.getByRole("button", {
        name: "English",
        pressed: false,
      });

      expect(english).toHaveFocus();
      await user.keyboard(key);
      expect(english).toHaveAttribute("aria-pressed", "true");
      expect(changes()).toHaveTextContent(/^1$/);
    },
  );

  it("toggles a genre on and off with Space", async () => {
    const user = userEvent.setup();
    render(<Choices filter="genre" />);
    await user.tab();
    await user.tab();
    const action = within(group("Genre")).getByRole("checkbox", {
      name: "Action",
      checked: false,
    });

    expect(action).toHaveFocus();
    await user.keyboard(" ");
    expect(action).toBeChecked();
    expect(changes()).toHaveTextContent(/^1$/);
    await user.keyboard(" ");
    expect(action).not.toBeChecked();
    expect(changes()).toHaveTextContent(/^2$/);
  });
});
