import { describe, expect, it } from "vitest";
import { createUnifiedTheme, type ThemeName } from "@/theme/color";

const themes: ThemeName[] = [
    "marquee",
    "ibm-carbon",
    "gitlab-pajamas",
    "material-design-3",
    "github-primer",
];

describe.each(themes)("%s fields", (name) => {
    it.each(["light", "dark"] as const)(
        "take the layer one step above the surface they sit on in %s mode",
        (mode) => {
            const theme = createUnifiedTheme(name, mode);
            expect(theme["field-01"]).toBe(theme["layer-01"]);
            expect(theme["field-02"]).toBe(theme["layer-02"]);
            expect(theme["field-03"]).toBe(theme["layer-03"]);
            expect(theme["field-popover"]).toBe(
                theme.popover === theme.background
                    ? theme["layer-01"]
                    : theme["layer-03"],
            );
        },
    );

    it("differ from the surface they sit on in light mode", () => {
        const theme = createUnifiedTheme(name, "light");
        expect(theme["field-01"]).not.toBe(theme.background);
        expect(theme["field-02"]).not.toBe(theme["layer-01"]);
        expect(theme["field-03"]).not.toBe(theme["layer-02"]);
        expect(theme["field-popover"]).not.toBe(theme.popover);
    });
});
