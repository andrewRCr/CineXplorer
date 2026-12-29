import { screen, waitFor, within } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { gate } from "@tests/helpers/web-locks";
import {
  pickerServer,
  pickerSetup,
  renderPicker,
} from "./orderedListPickerTestSupport";

pickerSetup();

const cases = [
  {
    list: "next_up",
    title: "Next Up",
    film: "Blue New",
    text: "Blue New",
    id: 3,
    patch: { user_next_up: true },
  },
  {
    list: "next_up",
    title: "Next Up",
    film: "Blue Pool",
    text: "",
    id: 1,
    patch: { user_next_up: true },
  },
  {
    list: "favorites",
    title: "Favorites",
    film: "Blue Seen",
    text: "",
    id: 4,
    patch: { user_favorite: true, press: true },
  },
] as const;

it.each(cases)(
  "adds $film to $title and clears and focuses the field with one toast where the pointer can hover",
  async ({ list, title, film, text, id, patch }) => {
    const { patches } = pickerServer();
    const { user } = renderPicker(list);
    const name = `Add a film to ${title}`;
    await user.click(screen.getByRole("button", { name }));
    const input = screen.getByRole("combobox", { name });
    if (text) await user.keyboard(text);
    await user.click(
      await screen.findByRole("option", { name: new RegExp(film) }),
    );
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveFocus();
    const notifications = within(
      await screen.findByRole("region", { name: /Notifications, bottom-end/ }),
    );
    await waitFor(() =>
      expect(
        notifications.getByRole("status", { name: `Added to ${title}.` }),
      ).toBeVisible(),
    );
    expect(notifications.getAllByRole("status")).toHaveLength(1);
    expect(
      notifications.getByRole("button", { name: `Undo, ${film}` }),
    ).toBeVisible();
    expect(patches).toEqual([{ id, ...patch }]);
  },
);

it("closes the picker to its focused button without a tooltip after a touch choice", async () => {
  const { patches } = pickerServer();
  const { user } = renderPicker("next_up", false, true);
  const name = "Add a film to Next Up";
  await user.click(screen.getByRole("button", { name }));
  await user.click(await screen.findByRole("option", { name: /Blue Pool/ }));

  const button = screen.getByRole("button", { name });
  expect(button).toHaveFocus();
  expect(button).not.toHaveAccessibleDescription();
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name })).not.toBeInTheDocument();
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Added to Next Up." }),
    ).toBeVisible(),
  );
  expect(patches).toEqual([{ id: 1, user_next_up: true }]);
});

it("clears the always-open field and keeps its focus after a touch choice", async () => {
  pickerServer();
  const { user } = renderPicker("next_up", true, true);
  const input = screen.getByRole("combobox", { name: "Add a film to Next Up" });
  await user.type(input, "Blue New");
  await user.click(await screen.findByRole("option", { name: /Blue New/ }));

  expect(input).toHaveValue("");
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute("aria-expanded", "false");
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "Added to Next Up." }),
    ).toBeVisible(),
  );
});

it("cannot choose the same film while its add is saving", async () => {
  const { controls, patches } = pickerServer();
  const save = gate();
  controls.beforeSave = () => save.wait;
  onTestFinished(save.release);
  const { user } = renderPicker();
  await user.click(
    screen.getByRole("button", { name: "Add a film to Next Up" }),
  );
  await user.keyboard("Blue New");
  await screen.findByRole("option", { name: /Blue New/ });
  await user.keyboard("{ArrowDown}{Enter}");
  await waitFor(() => expect(patches).toEqual([{ id: 3, user_next_up: true }]));
  await user.keyboard("Blue New");
  const choice = await screen.findByRole("option", { name: /Blue New/ });
  expect(choice).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("{ArrowDown}{Enter}");
  expect(patches).toHaveLength(1);
  save.release();
  await waitFor(() =>
    expect(screen.getByText("Added to Next Up.")).toBeVisible(),
  );
});

it.each([
  { list: "next_up", title: "Next Up", patch: { user_next_up: true } },
  {
    list: "favorites",
    title: "Favorites",
    patch: { user_favorite: true, press: true },
  },
] as const)(
  "shows a later $title read failure above the films and retries by keyboard",
  async ({ list, title, patch }) => {
    const { controls, patches } = pickerServer();
    const { user } = renderPicker(list);
    const name = `Add a film to ${title}`;
    await user.click(screen.getByRole("button", { name }));
    const input = screen.getByRole("combobox", { name });
    await user.keyboard("Blue New");
    controls.failList = true;
    await user.click(await screen.findByRole("option", { name: /Blue New/ }));
    await waitFor(() =>
      expect(
        screen.getByRole("status", { name: `Added to ${title}.` }),
      ).toBeVisible(),
    );

    await user.keyboard("Blue New");
    const choices = within(await screen.findByRole("listbox"));
    expect(await choices.findByText(`Couldn't load ${title}.`)).toBeVisible();
    expect(choices.getAllByRole("option")[0]).toHaveAccessibleName(/Retry/);
    expect(
      await choices.findByRole("option", {
        name: new RegExp(`Blue New.*In ${title}`),
      }),
    ).toHaveAttribute("aria-disabled", "true");
    controls.failList = false;
    await user.keyboard("{ArrowDown}{Enter}");
    expect(
      await choices.findByRole("option", {
        name: new RegExp(`Blue New.*In ${title} at #2`),
      }),
    ).toBeVisible();
    expect(input).toHaveFocus();
    expect(patches).toEqual([{ id: 3, ...patch }]);
  },
);
