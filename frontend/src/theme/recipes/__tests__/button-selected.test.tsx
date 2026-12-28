import { Button } from "@chakra-ui/react";
import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { expectResolvedColor, styleSystem } from "@tests/helpers/theme-styles";

function renderSubtle(selected?: boolean) {
  render(
    <Button variant="subtle" selected={selected}>
      Liked
    </Button>,
    { system: styleSystem },
  );
  return screen.getByRole("button", { name: "Liked" });
}

it("draws a subtle button that is on in gold with a gold edge", () => {
  const button = renderSubtle(true);
  expectResolvedColor(
    button,
    "background-color",
    "color-mix(in srgb, var(--chakra-colors-imdb-gold) 28%, transparent)",
  );
  expectResolvedColor(button, "color", "var(--chakra-colors-foreground)");
  expectResolvedColor(
    button,
    "border-top-color",
    "var(--chakra-colors-imdb-gold)",
  );
  expect(getComputedStyle(button).borderTopWidth).toBe("1px");
});

it("draws a subtle button that is off quietly, with an unseen edge as wide", () => {
  const button = renderSubtle(false);
  expectResolvedColor(
    button,
    "background-color",
    "color-mix(in srgb, var(--chakra-colors-foreground) 6%, transparent)",
  );
  expectResolvedColor(button, "color", "var(--chakra-colors-foreground)");
  expect(getComputedStyle(button).borderTopWidth).toBe("1px");
  expect(getComputedStyle(button).borderTopColor).toMatch(
    /^(transparent|rgba\(0, 0, 0, 0\))$/,
  );
});

it("keeps the subtle button's own colors when it can't be selected", () => {
  const button = renderSubtle();
  expectResolvedColor(
    button,
    "background-color",
    "var(--chakra-colors-button-subtle)",
  );
  expectResolvedColor(button, "color", "var(--chakra-colors-on-button-subtle)");
  expect(getComputedStyle(button).borderTopColor).toMatch(
    /^(transparent|rgba\(0, 0, 0, 0\))$/,
  );
});
