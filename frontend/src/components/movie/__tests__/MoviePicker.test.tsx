import { beforeEach, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { clearBrowserAuth } from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import { endpoint, movies, Probe } from "./MoviePicker.helpers";

beforeEach(clearBrowserAuth);

it.each([
  {
    input: "keyboard",
    selected: {
      tmdbId: 2,
      title: "Alpine",
      year: "2023",
      posterPath: "/poster-ba.jpg",
    },
  },
  {
    input: "pointer",
    selected: {
      tmdbId: 5,
      title: "Alley",
      year: "2020",
      posterPath: "/poster-mi.jpg",
    },
  },
])(
  "shows all eight suggestions in response order and chooses a film by $input",
  async ({ input, selected }) => {
    server.use(
      http.get(endpoint, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.get("query") === "al" ? movies : [],
        ),
      ),
    );
    const user = userEvent.setup();
    render(<Probe />);
    const field = screen.getByRole("combobox", { name: "Film" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(field, "A");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(field, "L");
    const selectedName = `${selected.title} ${selected.year}`;
    const selectedOption = await screen.findByRole("option", {
      name: selectedName,
    });
    const list = within(screen.getByRole("listbox"));
    const options = list.getAllByRole("option");
    expect(options).toHaveLength(8);
    for (const [index, movie] of movies.entries()) {
      expect(options[index]).toHaveAccessibleName(
        `${movie.title} ${movie.year}`,
      );
      const option = list.getByRole("option", {
        name: `${movie.title} ${movie.year}`,
      });
      expect(option).toBeVisible();
      expect(within(option).getByText(movie.title)).toBeVisible();
      expect(within(option).getByText(String(movie.year))).toBeVisible();
      const poster = within(option).getByRole("presentation");
      expect(poster).toBeVisible();
      expect(poster).toHaveAttribute(
        "src",
        `https://image.tmdb.org/t/p/w92${movie.poster_path}`,
      );
    }
    if (input === "keyboard")
      await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    else await user.click(selectedOption);
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: "Chosen film" }),
      ).toHaveTextContent(JSON.stringify(selected)),
    );
    await waitFor(() =>
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument(),
    );
    await user.click(field);
    const chosen = await screen.findByRole("option", { name: selectedName });
    expect(screen.getByRole("option", { name: "Alpha 2024" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(chosen).toHaveAttribute("aria-selected", "true");
    expect(within(chosen).getByLabelText("Selected")).toBeVisible();
  },
);

it("keeps the list closed below the normalized minimum", async () => {
  server.use(http.get(endpoint, () => HttpResponse.json(movies)));
  const user = userEvent.setup();
  render(<Probe />);
  const field = screen.getByRole("combobox", { name: "Film" });
  await user.click(field);
  await user.paste("\u0085A\u0085");
  expect(field).toHaveValue("\u0085A\u0085");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  await user.clear(field);
  await user.type(field, "AL");
  expect(
    await screen.findByRole("option", { name: "Alpha 2024" }),
  ).toBeVisible();
  await user.keyboard("{Backspace}");
  expect(field).toHaveValue("A");
  expect(field).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryAllByRole("option")).toHaveLength(0);
  await user.type(field, "L");
  expect(
    await screen.findByRole("option", { name: "Alpha 2024" }),
  ).toBeVisible();
});
