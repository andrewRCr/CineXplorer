import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { defaultSystem } from "@/theme";
import LibrarySortSelect from "../LibrarySortSelect";
import { watchlistSorts } from "../librarySort";

/**
 * border colors from rules outside the cascade layers that match the element, hover rules included (they sit in a
 * hover media block): the trigger's own resting border sits there and outranks every recipe state, so the states it
 * needs must sit there too
 */
function ownBorderColors(element: Element) {
  const colors: string[] = [];
  const read = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) read(rule.cssRules);
      else if (
        rule instanceof CSSStyleRule &&
        element.matches(rule.selectorText)
      ) {
        const color = rule.style.getPropertyValue("border-color");
        if (color) colors.push(color);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) read(sheet.cssRules);
  return colors;
}

it("raises the sort trigger's border a level on hover and while open", () => {
  const first = watchlistSorts[0];
  if (!first) throw new Error("Watchlist sorts must exist");
  render(
    <LibrarySortSelect
      options={watchlistSorts}
      value={`${first.sort}:${first.direction}`}
      onChange={() => {}}
    />,
    { system: defaultSystem },
  );
  const trigger = screen.getByRole("combobox", { name: /sort by/i });
  const raised = "var(--chakra-colors-border-strong-02)";
  expect(ownBorderColors(trigger)).not.toContain(raised);
  trigger.setAttribute("data-hover", "");
  expect(ownBorderColors(trigger)).toContain(raised);
  trigger.removeAttribute("data-hover");
  trigger.setAttribute("aria-expanded", "true");
  expect(ownBorderColors(trigger)).toContain(raised);
});
