import { describe, expect, it } from "vitest";
import { createUnifiedTheme } from "@/theme/color";
import { themeNames } from "@/theme/color/registry";
import { validateTheme } from "@/theme/color/contrast-checks";

describe.each(themeNames)("%s fields", (name) => {
    it("take the layer one step above the surface they sit on in light mode", () => {
        const theme = createUnifiedTheme(name, "light");
        expect(theme["field-01"]).toBe(theme["layer-01"]);
        expect(theme["field-02"]).toBe(theme["layer-02"]);
        expect(theme["field-03"]).toBe(theme["layer-03"]);
    });

    it("take the surface they sit on in dark mode", () => {
        const theme = createUnifiedTheme(name, "dark");
        expect(theme["field-01"]).toBe(theme.background);
        expect(theme["field-02"]).toBe(theme["layer-01"]);
        expect(theme["field-03"]).toBe(theme["layer-02"]);
    });

    it("keep the field border clear of every light fill", () => {
        const fills = ["field-01", "field-02", "field-03"];
        const results = validateTheme(
            createUnifiedTheme(name, "light"),
            name,
            "light",
            fills.map((bg) => ({
                fg: "border-strong-01",
                bg,
                threshold: "ui" as const,
            })),
        );
        for (const result of results)
            expect(result.passed, `${result.pair.bg} ${result.ratio}`).toBe(
                true,
            );
    });

    it("differ from the surface they sit on in light mode", () => {
        const theme = createUnifiedTheme(name, "light");
        expect(theme["field-01"]).not.toBe(theme.background);
        expect(theme["field-02"]).not.toBe(theme["layer-01"]);
        expect(theme["field-03"]).not.toBe(theme["layer-02"]);
    });
});
