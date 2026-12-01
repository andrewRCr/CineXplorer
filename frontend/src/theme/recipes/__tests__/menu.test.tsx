import { Button, Menu } from "@chakra-ui/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { render, screen, waitFor, within } from "@tests/helpers/test-renderer";
import {
  expectForcedColorsOutline,
  expectResolvedColor,
  styleSystem,
} from "@tests/helpers/theme-styles";

function ActionsMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button>Actions</Button>
      </Menu.Trigger>
      <Menu.Positioner>
        <Menu.Content>
          <Menu.Item value="rename">Rename</Menu.Item>
          <Menu.Item value="archive">Archive</Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Menu.Root>
  );
}

it("fills the highlighted menu item with tertiary and on-tertiary text", async () => {
  const user = userEvent.setup();
  render(<ActionsMenu />, { system: styleSystem });
  await user.click(screen.getByRole("button", { name: "Actions" }));
  const menu = await screen.findByRole("menu");
  await user.keyboard("{ArrowDown}");
  const highlighted = within(menu)
    .getAllByRole("menuitem")
    .find((item) => item.hasAttribute("data-highlighted"));
  if (!highlighted) throw new Error("No highlighted menu item");
  expectResolvedColor(
    highlighted,
    "background-color",
    "var(--chakra-colors-tertiary)",
  );
  expectResolvedColor(highlighted, "color", "var(--chakra-colors-on-tertiary)");
});

it("draws an inset outline only around the keyboard-highlighted menu item in forced colors", async () => {
  const user = userEvent.setup();
  render(<ActionsMenu />, { system: styleSystem });
  await user.tab();
  await user.keyboard("{ArrowDown}");
  const menu = await screen.findByRole("menu");
  await waitFor(() => expect(menu).toHaveFocus());
  await user.keyboard("{ArrowDown}");

  const rename = within(menu).getByRole("menuitem", { name: "Rename" });
  const archive = within(menu).getByRole("menuitem", { name: "Archive" });
  expect(archive).toHaveAttribute("data-highlighted");
  expectForcedColorsOutline(archive, rename);
});
