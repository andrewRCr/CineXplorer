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
function ownRules(element: Element, property = "border-color") {
  const found: { selector: string; color: string }[] = [];
  const read = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) read(rule.cssRules);
      else if (
        rule instanceof CSSStyleRule &&
        element.matches(rule.selectorText)
      ) {
        const color = rule.style.getPropertyValue(property);
        if (color) found.push({ selector: rule.selectorText, color });
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) read(sheet.cssRules);
  return found;
}

function ownBorderColors(element: Element) {
  return ownRules(element).map((rule) => rule.color);
}

function renderSort() {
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
  return screen.getByRole("combobox", { name: /sort by/i });
}

it("raises the sort trigger's border a level on hover and while open", () => {
  const trigger = renderSort();
  const raised = "var(--chakra-colors-border-strong-02)";
  expect(ownBorderColors(trigger)).not.toContain(raised);
  trigger.setAttribute("data-hover", "");
  expect(ownBorderColors(trigger)).toContain(raised);
  trigger.removeAttribute("data-hover");
  trigger.setAttribute("aria-expanded", "true");
  expect(ownBorderColors(trigger)).toContain(raised);
});

it("keeps the keyboard focus border and fill under the pointer", () => {
  const trigger = renderSort();
  trigger.setAttribute("data-hover", "");
  trigger.setAttribute("data-focus-visible", "");
  // the hover rule outranks a focus rule on its own, so focus needs a rule for both states
  const both = (property: string, color: string) =>
    ownRules(trigger, property).some(
      (rule) =>
        rule.selector.includes("hover") &&
        rule.selector.includes("focus-visible") &&
        rule.color === color,
    );
  expect(both("border-color", "var(--chakra-colors-tertiary)")).toBe(true);
  expect(both("background-color", "var(--chakra-colors-field-01)")).toBe(true);
});
