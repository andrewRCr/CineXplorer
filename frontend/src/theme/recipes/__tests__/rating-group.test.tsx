import { RatingGroup } from "@chakra-ui/react";
import { FaStar } from "react-icons/fa";
import { expect, it } from "vitest";
import { FilmRating } from "@/components/movie/tracking/FilmRating";
import { render, screen } from "@tests/helpers/test-renderer";
import { resolveTokenColor, styleSystem } from "@tests/helpers/theme-styles";

it("fills whole and half rating stars with the personal-rating gold", () => {
  render(
    <RatingGroup.Root allowHalf count={5} value={3.5}>
      <RatingGroup.Label>Rating</RatingGroup.Label>
      <RatingGroup.Control>
        {[1, 2, 3, 4, 5].map((index) => (
          <RatingGroup.Item key={index} index={index}>
            <RatingGroup.ItemIndicator
              icon={<FaStar data-testid={`star-${index}`} />}
            />
          </RatingGroup.Item>
        ))}
      </RatingGroup.Control>
    </RatingGroup.Root>,
    { system: styleSystem },
  );
  for (const [index, name] of [
    [1, "1 stars"],
    [4, "3.5 stars"],
  ] as const) {
    const item = screen.getByRole("radio", { name });
    const foreground = screen
      .getAllByTestId(`star-${index}`)
      .find((icon) => icon.hasAttribute("data-fg"));
    if (!foreground) throw new Error("Rating indicator is missing");
    expect(getComputedStyle(foreground).color).toBe(
      resolveTokenColor(item, "color", "var(--chakra-colors-imdb-gold)"),
    );
  }
});

it.each([
  { surface: "the film panel", inPopup: false, border: "border-strong-01" },
  { surface: "the raised pop-up", inPopup: true, border: "border-strong-02" },
])("draws an empty star as an outline on $surface", ({ inPopup, border }) => {
  render(
    <FilmRating
      tmdbId={550}
      rating={7}
      status="authenticated"
      inPopup={inPopup}
      flushRef={null}
      allowAction={() => true}
      onSave={() => {}}
    />,
    { system: styleSystem },
  );
  const empty = screen.getByRole("radio", { name: "5 stars" });
  // each star is drawn twice, the empty one under the gold
  /* eslint-disable testing-library/no-node-access -- a star's two drawings have no role or name */
  const [outline, gold] = empty.querySelectorAll("svg");
  const shape = outline?.querySelector("path");
  /* eslint-enable testing-library/no-node-access */
  if (!outline || !gold || !shape)
    throw new Error("Rating indicator is missing");
  expect(getComputedStyle(shape).fill).toBe("none");
  expect(getComputedStyle(outline).stroke).toBe("currentcolor");
  expect(getComputedStyle(outline).color).toBe(
    resolveTokenColor(empty, "color", `var(--chakra-colors-${border})`),
  );
  expect(getComputedStyle(gold).color).toBe("rgba(0, 0, 0, 0)");
});
