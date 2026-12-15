import type { ReactElement } from "react";
import { Select, createListCollection } from "@chakra-ui/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { render, screen, waitFor, within } from "@tests/helpers/test-renderer";
import {
  expectForcedColorsOutline,
  expectResolvedColor,
  resolveTokenColor,
  styleSystem,
} from "@tests/helpers/theme-styles";

const collection = createListCollection({ items: ["One", "Two"] });

function Field({ disabled = false }) {
  return (
    <Select.Root collection={collection} disabled={disabled}>
      <Select.Label>Choice</Select.Label>
      <Select.Control>
        <Select.Trigger>
          <Select.ValueText placeholder="Choose" />
        </Select.Trigger>
        <Select.Indicator aria-label="Dropdown arrow" />
      </Select.Control>
    </Select.Root>
  );
}

it.each([false, true])(
  "uses the theme's select indicator color (disabled=%s)",
  (disabled) => {
    render(<Field disabled={disabled} />, { system: styleSystem });
    expectResolvedColor(
      screen.getByLabelText("Dropdown arrow"),
      "color",
      `var(--chakra-colors-${disabled ? "on-muted" : "foreground"})`,
    );
  },
);

it("marks keyboard focus on the select border alone", async () => {
  const user = userEvent.setup();
  render(<Field />, { system: styleSystem });
  await user.tab();
  const trigger = screen.getByRole("combobox", { name: "Choice" });
  expect(trigger).toHaveFocus();
  expectResolvedColor(trigger, "border-color", "var(--chakra-colors-tertiary)");
  expect(getComputedStyle(trigger).outlineStyle).toBe("none");
});

/** whether a rule for hover and keyboard focus together sets the property to the value */
function setsUnderHoverAndFocus(
  element: Element,
  property: string,
  value: string,
) {
  const read = (rules: CSSRuleList): boolean =>
    Array.from(rules).some((rule) => {
      if (rule instanceof CSSMediaRule) return read(rule.cssRules);
      return (
        rule instanceof CSSStyleRule &&
        rule.selectorText.includes("hover") &&
        rule.selectorText.includes("focus-visible") &&
        element.matches(rule.selectorText) &&
        rule.style.getPropertyValue(property) === value
      );
    });
  return Array.from(document.styleSheets).some((sheet) => read(sheet.cssRules));
}

it("keeps the focus border and fill when the pointer is on a focused select", () => {
  render(<Field />, { system: styleSystem });
  const trigger = screen.getByRole("combobox", { name: "Choice" });
  // the hover rule outranks a focus rule on its own, so focus needs a rule for both states
  trigger.setAttribute("data-hover", "");
  trigger.setAttribute("data-focus-visible", "");
  expect(
    setsUnderHoverAndFocus(
      trigger,
      "border-color",
      "var(--chakra-colors-tertiary)",
    ),
  ).toBe(true);
  expect(
    setsUnderHoverAndFocus(
      trigger,
      "background",
      "var(--chakra-colors-field-02)",
    ),
  ).toBe(true);
});

const options = createListCollection({ items: ["One", "Two", "Three"] });

function Picker() {
  return (
    <Select.Root collection={options} defaultValue={["Two"]}>
      <Select.Label>Pick</Select.Label>
      <Select.Control>
        <Select.Trigger>
          <Select.ValueText placeholder="Pick" />
        </Select.Trigger>
      </Select.Control>
      <Select.Positioner>
        <Select.Content>
          {options.items.map((item) => (
            <Select.Item key={item} item={item}>
              {item}
              <Select.ItemIndicator data-testid={`check-${item}`} />
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Positioner>
    </Select.Root>
  );
}

/** the two trigger border roles differ only in dark mode, so border tests render there */
function renderDark(ui: ReactElement) {
  return render(<div className="dark">{ui}</div>, { system: styleSystem });
}

function expectDistinctBorderRoles(element: HTMLElement) {
  expect(
    resolveTokenColor(
      element,
      "border-color",
      "var(--chakra-colors-border-strong-02)",
    ),
  ).not.toBe(
    resolveTokenColor(
      element,
      "border-color",
      "var(--chakra-colors-border-strong-01)",
    ),
  );
}

async function openPicker({ dark = false } = {}) {
  const user = userEvent.setup();
  if (dark) renderDark(<Picker />);
  else render(<Picker />, { system: styleSystem });
  const trigger = screen.getByRole("combobox", { name: "Pick" });
  await user.click(trigger);
  const list = await screen.findByRole("listbox");
  // the open list takes focus a frame later; keys pressed before then reach the trigger instead
  await waitFor(() => expect(list).toHaveFocus());
  return { user, trigger, list };
}

it("fills the resting trigger with field-02 and draws its border in border-strong-01", () => {
  renderDark(<Field />);
  const trigger = screen.getByRole("combobox", { name: "Choice" });
  expectDistinctBorderRoles(trigger);
  expectResolvedColor(
    trigger,
    "background-color",
    "var(--chakra-colors-field-02)",
  );
  expectResolvedColor(
    trigger,
    "border-color",
    "var(--chakra-colors-border-strong-01)",
  );
});

it("draws the open trigger's border in border-strong-02", async () => {
  const { trigger } = await openPicker({ dark: true });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expectDistinctBorderRoles(trigger);
  expectResolvedColor(
    trigger,
    "border-color",
    "var(--chakra-colors-border-strong-02)",
  );
});

it("fills the highlighted option with tertiary and on-tertiary text", async () => {
  const { user, list } = await openPicker();
  await user.keyboard("{ArrowDown}");
  const highlighted = within(list)
    .getAllByRole("option")
    .find((option) => option.hasAttribute("data-highlighted"));
  if (!highlighted) throw new Error("No highlighted option");
  expectResolvedColor(
    highlighted,
    "background-color",
    "var(--chakra-colors-tertiary)",
  );
  expectResolvedColor(highlighted, "color", "var(--chakra-colors-on-tertiary)");
});

it("marks the chosen option with its check mark rather than a fill", async () => {
  const { user, list } = await openPicker();
  await user.keyboard("{ArrowDown}");
  const chosen = within(list).getByRole("option", { name: "Two" });
  expect(chosen).toHaveAttribute("aria-selected", "true");
  expect(chosen).not.toHaveAttribute("data-highlighted");
  expect(getComputedStyle(chosen).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  expect(screen.getByTestId("check-Two")).toBeVisible();
  expect(screen.getByTestId("check-One")).not.toBeVisible();
});

it("draws an inset outline only around the keyboard-highlighted select option in forced colors", async () => {
  const { user, list } = await openPicker();
  await user.keyboard("{ArrowDown}");

  const options = within(list);
  const highlighted = options.getByRole("option", { name: "Three" });
  expect(highlighted).toHaveAttribute("data-highlighted");
  expectForcedColorsOutline(
    highlighted,
    options.getByRole("option", { name: "One" }),
    options.getByRole("option", { name: "Two", selected: true }),
  );
});

it("gives placeholders the muted theme role globally", () => {
  expect(styleSystem.getGlobalCss()).toMatchObject({
    "&*::placeholder": { color: "var(--chakra-colors-on-muted)" },
  });
});
