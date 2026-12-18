import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { defaultSystem } from "@/theme";
import { StyledInput } from "../StyledInput";
import { StyledTextarea } from "../StyledTextarea";

/** whether any hover rule would apply to the element once the pointer is on it */
function takesHover(element: Element) {
  const read = (rules: CSSRuleList): boolean =>
    Array.from(rules).some((rule) => {
      if (rule instanceof CSSMediaRule) return read(rule.cssRules);
      if (!(rule instanceof CSSStyleRule)) return false;
      const selector = rule.selectorText;
      return (
        selector.includes(":hover") &&
        element.matches(selector.replaceAll(":hover", ""))
      );
    });
  return Array.from(document.styleSheets).some((sheet) => read(sheet.cssRules));
}

it.each([
  ["input", StyledInput],
  ["textarea", StyledTextarea],
] as const)(
  "leaves a disabled %s's fill alone under the pointer",
  (_, Field) => {
    render(
      <>
        <Field aria-label="Enabled" />
        <Field aria-label="Disabled" disabled />
      </>,
      { system: defaultSystem },
    );
    expect(takesHover(screen.getByLabelText("Enabled"))).toBe(true);
    expect(takesHover(screen.getByLabelText("Disabled"))).toBe(false);
  },
);
