import { createSystem } from "@chakra-ui/react";
import { expect } from "vitest";
import { defaultSystem } from "@/theme";

/** jsdom resolves recipe colors when the project's cascade layers are disabled. */
export const styleSystem = createSystem(defaultSystem._config, {
    disableLayers: true,
});

/** Resolve a token beside the element, preserving its inherited styles. */
export function resolveTokenStyle(
    element: Element,
    property: string,
    expression: string,
): string {
    const reference = document.createElement("span");
    reference.style.setProperty(property, expression, "important");
    element.after(reference);
    try {
        return getComputedStyle(reference).getPropertyValue(property);
    } finally {
        reference.remove();
    }
}

export function resolveTokenColor(
    element: HTMLElement,
    property: string,
    expression: string,
): string {
    const expected = resolveTokenStyle(element, property, expression);
    expect(expected).not.toBe("");
    expect(expected).not.toBe("transparent");
    expect(expected).not.toBe("rgba(0, 0, 0, 0)");
    expect(expected).not.toContain("var(");
    return expected;
}

/** Compare the rendered color with an independently resolved semantic expression. */
export function expectResolvedColor(
    element: HTMLElement,
    property: string,
    expression: string,
) {
    expect(element).toBeInTheDocument();
    const expected = resolveTokenColor(element, property, expression);
    expect(getComputedStyle(element).getPropertyValue(property)).toBe(expected);
}

function readForcedColorsOutline(element: HTMLElement) {
    const outline: Record<string, string> = {};
    // jsdom exposes the emitted media rules through CSSOM without applying them.
    for (const sheet of document.styleSheets) {
        for (const media of sheet.cssRules) {
            if (
                !(media instanceof CSSMediaRule) ||
                media.conditionText !== "(forced-colors: active)"
            )
                continue;
            for (const rule of media.cssRules) {
                if (
                    !(rule instanceof CSSStyleRule) ||
                    !element.matches(rule.selectorText)
                )
                    continue;
                for (const property of Array.from(rule.style)) {
                    if (
                        property === "outline" ||
                        property.startsWith("outline-")
                    )
                        outline[property] =
                            rule.style.getPropertyValue(property);
                }
            }
        }
    }
    return outline;
}

export function expectForcedColorsOutline(
    highlighted: HTMLElement,
    ...otherItems: HTMLElement[]
) {
    expect(readForcedColorsOutline(highlighted)).toEqual({
        "outline-width": "2px",
        "outline-style": "solid",
        "outline-color": "highlight",
        "outline-offset": "-2px",
    });
    for (const item of otherItems) {
        expect(readForcedColorsOutline(item)).toEqual({});
    }
}
