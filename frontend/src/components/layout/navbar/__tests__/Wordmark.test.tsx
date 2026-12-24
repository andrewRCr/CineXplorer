import { describe, expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { expectResolvedColor, styleSystem } from "@tests/helpers/theme-styles";
import Wordmark from "../Wordmark";

const beam = {
  light: ["rgb(187, 47, 36)", "rgb(23, 114, 66)", "rgb(42, 94, 201)"],
  dark: ["rgb(255, 84, 73)", "rgb(60, 203, 122)", "rgb(90, 151, 255)"],
};

describe.each(["light", "dark"] as const)("in %s mode", (mode) => {
  it("draws the name and the mark in the text color, with the beam's own three colors", () => {
    render(
      <div className={mode}>
        <Wordmark />
      </div>,
      { system: styleSystem },
    );
    const link = screen.getByRole("link", { name: "CineXplorer" });
    expectResolvedColor(link, "color", "var(--chakra-colors-foreground)");
    // hidden from assistive technology, so no query finds them
    // eslint-disable-next-line testing-library/no-node-access
    const drawings = [...link.querySelectorAll("svg")];
    expect(drawings).toHaveLength(2);
    for (const drawing of drawings) {
      expect(drawing).toHaveAttribute("aria-hidden", "true");
      // eslint-disable-next-line testing-library/no-node-access
      const [letters, ...stripes] = drawing.querySelectorAll("path");
      expect(letters).toHaveAttribute("fill", "currentColor");
      expect(
        stripes.map((stripe) =>
          getComputedStyle(stripe).getPropertyValue("fill"),
        ),
      ).toEqual(beam[mode]);
    }
  });
});
