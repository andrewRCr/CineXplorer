import { Drawer } from "@chakra-ui/react";
import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { styleSystem } from "@tests/helpers/theme-styles";

it("takes a closing sheet away as fast as its dimming, with no slow end", () => {
  render(
    <Drawer.Root
      open={false}
      lazyMount={false}
      unmountOnExit={false}
      placement="bottom"
    >
      <Drawer.Backdrop data-testid="dimming" />
      <Drawer.Positioner>
        <Drawer.Content data-testid="sheet" />
      </Drawer.Positioner>
    </Drawer.Root>,
    { system: styleSystem },
  );
  const sheet = getComputedStyle(screen.getByTestId("sheet"));
  const dimming = getComputedStyle(screen.getByTestId("dimming"));
  expect(sheet.animationName).toContain("slide-to-bottom-full");
  expect(sheet.animationDuration).not.toBe("");
  expect(sheet.animationDuration).toBe(dimming.animationDuration);
  // it gathers speed all the way, so its last pixels don't linger
  expect(sheet.animationTimingFunction).toBe("cubic-bezier(0.42, 0, 1, 1)");
});
