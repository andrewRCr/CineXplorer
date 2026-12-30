import { describe, expect, it } from "vitest";
import { rgb as getContrast } from "wcag-contrast";
import {
    ALL_TOKEN_PAIRS,
    THRESHOLDS,
    validateTheme,
    type TokenPair,
} from "@/theme/color/contrast-checks";
import { resolveColorStack } from "@/theme/color/contrast";
import { createUnifiedTheme, type ThemeName } from "@/theme/color";
import { themeNames as themes } from "@/theme/color/registry";

const surfaces = ["background", "layer-01", "layer-02", "layer-03"];
const chipSurfaces = [...surfaces, "layer-hover-01", "layer-hover-02"];
const statuses = ["success", "destructive", "warning", "info"];
const backdropPair = {
    fg: "on-backdrop",
    bg: "backdrop",
    backdrop: ["#ffffff"],
    threshold: "ui",
} satisfies TokenPair;
interface RequiredPair extends TokenPair {
    themes?: readonly ThemeName[];
}
// what Explore's filters draw in the bar, and in the sheet and the pop-ups
const exploreFilters: TokenPair[] = [
    // a control's words, off and on and under the pointer, and the number on Filters
    { fg: "foreground", bg: "field-02" },
    ...["imdb-gold/28", "tertiary/8", "primary/8"].map((bg) => ({
        fg: "foreground",
        bg,
        backdrop: ["layer-01"],
    })),
    { fg: "layer-01", bg: "imdb-gold" },
    // its edge on both sides, off and on and open, and the sort menu's
    ...["layer-01", "field-02"].map((bg) => ({
        fg: "button-outline",
        bg,
        threshold: "ui" as const,
    })),
    ...["imdb-gold", "border-strong-02"].map((fg) => ({
        fg,
        bg: "layer-01",
        threshold: "ui" as const,
    })),
    // the words of an open control whose filter is on, and a choice's, off and on and under the pointer
    { fg: "imdb-gold", bg: "layer-02" },
    ...["imdb-gold/28", "foreground/6", "foreground/12"].map((bg) => ({
        fg: "foreground",
        bg,
        backdrop: ["layer-02"],
    })),
    // a row's value and "Any", at rest and under the pointer
    { fg: "foreground", bg: "layer-02" },
    { fg: "on-muted", bg: "layer-02" },
    { fg: "foreground", bg: "tertiary/8", backdrop: ["layer-02"] },
    // Clear all in the bar and below it
    ...["layer-01", "layer-02"].flatMap((surface) => [
        { fg: "destructive", bg: surface },
        { fg: "destructive", bg: "tertiary/8", backdrop: [surface] },
    ]),
    // From and To, and the outline they share with their pop-up
    { fg: "foreground", bg: "field-03" },
    ...["layer-02", "field-03"].map((bg) => ({
        fg: "border-strong-02",
        bg,
        threshold: "ui" as const,
    })),
    // keyboard focus: a ring, a menu's edge, and the marked row of a list in the sheet
    ...["layer-01", "layer-02"].map((bg) => ({
        fg: "ring",
        bg,
        threshold: "ui" as const,
    })),
    ...["layer-01", "field-02", "layer-02", "field-03", "layer-03"].map(
        (bg) => ({ fg: "tertiary", bg, threshold: "ui" as const }),
    ),
];
const required: RequiredPair[] = [
    ...["success", "foreground", "destructive"].flatMap((fg) =>
        chipSurfaces.map((bg) => ({ fg, bg, threshold: "ui" as const })),
    ),
    ...chipSurfaces.map((bg) => ({ fg: "foreground", bg })),
    { fg: "border-subtle-01", bg: "background", threshold: "decorative" },
    {
        fg: "border-subtle-01",
        bg: "layer-01",
        threshold: "decorative",
        themes: ["marquee"],
    },
    { fg: "tertiary", bg: "layer-01", threshold: "ui" },
    { fg: "on-tertiary", bg: "tertiary" },
    { fg: "ring", bg: "layer-01", threshold: "ui" },
    ...["beam-red", "beam-green", "beam-blue"].map((fg) => ({
        fg,
        bg: "layer-01",
        threshold: "ui" as const,
    })),
    { fg: "on-badge", bg: "badge" },
    { fg: "on-primary", bg: "primary" },
    { fg: "on-primary", bg: "primary-hover" },
    { fg: "on-primary", bg: "primary-active" },
    { fg: "on-button-subtle", bg: "secondary-hover" },
    ...["background", "layer-01"].flatMap((surface): TokenPair[] => [
        { fg: "on-button-secondary", bg: surface },
        { fg: "button-outline", bg: surface, threshold: "ui" },
        { fg: "on-muted", bg: surface, threshold: "ui" },
        ...["button-secondary-hover", "button-secondary-pressed"].map(
            (bg): TokenPair => ({
                fg: "on-muted",
                bg,
                backdrop: [surface],
                threshold: "ui",
            }),
        ),
        {
            fg: "on-button-secondary",
            bg: "button-secondary-hover",
            backdrop: [surface],
        },
        {
            fg: "on-button-secondary",
            bg: "button-secondary-pressed",
            backdrop: [surface],
        },
    ]),
    { fg: "on-muted", bg: "background" },
    { fg: "foreground", bg: "layer-02", threshold: "ui" },
    // a field's text, placeholder and border on its fill
    ...["field-01", "field-02", "field-03"].map((bg) => ({
        fg: "foreground",
        bg,
    })),
    ...["field-01", "field-02"].map((bg) => ({
        fg: "on-muted",
        bg,
    })),
    { fg: "border-strong-01", bg: "field-01", threshold: "ui" },
    { fg: "border-strong-01", bg: "field-02", threshold: "ui" },
    ...statuses.flatMap((fg) => surfaces.map((bg) => ({ fg, bg }))),
    {
        fg: "border-subtle-01",
        bg: "layer-03",
        threshold: "decorative",
        themes: ["marquee"],
    },
    ...statuses.flatMap((status) =>
        surfaces.flatMap((surface): RequiredPair[] => [
            { fg: status, bg: `${status}/10`, backdrop: [surface] },
            { fg: "foreground", bg: `${status}/10`, backdrop: [surface] },
            {
                fg: "on-button-outline",
                bg: `${status}/10`,
                backdrop: [surface],
            },
            {
                fg: "border-strong-02",
                bg: `${status}/10`,
                backdrop: [surface],
                threshold: "ui",
                themes: ["marquee"],
            },
            {
                fg: "tertiary",
                bg: `${status}/10`,
                backdrop: [surface],
                threshold: "ui",
                themes: ["marquee"],
            },
        ]),
    ),
    // a mark's icon on its circle, on and off and under the pointer, over the film panel and the film pop-up
    ...["layer-01", "layer-02"].flatMap((surface): RequiredPair[] => [
        {
            fg: "imdb-gold",
            bg: "imdb-gold/28",
            backdrop: [surface],
            threshold: "ui",
        },
        {
            fg: "foreground",
            bg: "foreground/6",
            backdrop: [surface],
            threshold: "ui",
        },
        {
            fg: "foreground",
            bg: "foreground/12",
            backdrop: [surface],
            threshold: "ui",
        },
    ]),
    // a filter of the library's on the page, on and off and under the pointer
    { fg: "foreground", bg: "imdb-gold/28" },
    { fg: "foreground", bg: "foreground/6" },
    { fg: "foreground", bg: "foreground/12" },
    // the edge of a filter that is on, and a gold icon with nothing behind it
    { fg: "imdb-gold", bg: "background", threshold: "ui" },
    ...exploreFilters,
];

function applicable(pair: RequiredPair, theme: ThemeName) {
    return !pair.themes || pair.themes.includes(theme);
}
function matchingPairs(pair: RequiredPair, theme: ThemeName) {
    return ALL_TOKEN_PAIRS.filter(
        (candidate: RequiredPair) =>
            candidate.fg === pair.fg &&
            candidate.bg === pair.bg &&
            JSON.stringify(candidate.backdrop ?? ["background"]) ===
                JSON.stringify(pair.backdrop ?? ["background"]) &&
            THRESHOLDS[candidate.threshold ?? "text"] >=
                THRESHOLDS[pair.threshold ?? "text"] &&
            applicable(candidate, theme),
    );
}

it("validates white on the backdrop over fixed white in every palette and mode", () => {
    const pair = ALL_TOKEN_PAIRS.find(
        ({ fg, bg }) => fg === "on-backdrop" && bg === "backdrop",
    );
    expect(pair).toEqual(backdropPair);
    if (!pair) throw new Error("Missing backdrop contrast pair");
    for (const theme of themes) {
        for (const mode of ["light", "dark"] as const) {
            const [result] = validateTheme(
                createUnifiedTheme(theme, mode),
                theme,
                mode,
                [pair],
            );
            expect(result?.fgValue).toBe("rgb(255, 255, 255)");
            expect(result?.ratio).toBeCloseTo(8.52);
            expect(result?.ratio).toBeGreaterThanOrEqual(3);
            expect(result?.passed).toBe(true);
        }
    }
});

it("names a missing backing rather than the foreground painted over it", () => {
    const pair = ALL_TOKEN_PAIRS.find(
        ({ fg, bg }) => fg === "on-backdrop" && bg === "backdrop",
    );
    if (!pair) throw new Error("Missing backdrop contrast pair");
    const [theme] = themes;
    if (!theme) throw new Error("Missing a palette");
    const [result] = validateTheme(
        { ...createUnifiedTheme(theme, "light"), backdrop: "" },
        theme,
        "light",
        [pair],
    );
    expect(result?.passed).toBe(false);
    expect(result?.reason).toBe("Missing token: backdrop");
});

it("fails dots on the backdrop that are painted fully transparent", () => {
    const pair = ALL_TOKEN_PAIRS.find(
        ({ fg, bg }) => fg === "on-backdrop" && bg === "backdrop",
    );
    if (!pair) throw new Error("Missing backdrop contrast pair");
    const [theme] = themes;
    if (!theme) throw new Error("Missing a palette");
    const [result] = validateTheme(
        {
            ...createUnifiedTheme(theme, "light"),
            "on-backdrop": "rgba(255, 255, 255, 0)",
        },
        theme,
        "light",
        [pair],
    );
    expect(result?.fgValue).toBe(result?.bgValue);
    expect(result?.ratio).toBeCloseTo(1);
    expect(result?.passed).toBe(false);
});

it.each([
    { fg: "foreground", backdrop: ["#000000"] },
    { fg: "foreground", backdrop: ["#ffffff"] },
    { fg: "on-muted", backdrop: ["#000000"] },
    { fg: "on-muted", backdrop: ["#ffffff"] },
])(
    "holds $fg to 4.5:1 on the watchlist panel over $backdrop in every palette and mode",
    ({ fg, backdrop }) => {
        const pair = { fg, bg: "background/90", backdrop };
        for (const theme of themes) {
            const registered = matchingPairs(pair, theme);
            expect(registered).toHaveLength(1);
            for (const mode of ["light", "dark"] as const) {
                const [result] = validateTheme(
                    createUnifiedTheme(theme, mode),
                    theme,
                    mode,
                    registered,
                );
                expect(result?.ratio).toBeGreaterThanOrEqual(4.5);
                expect(result?.passed).toBe(true);
            }
        }
    },
);

describe("the bars' see-through surface", () => {
    // what a page can put behind a bar, from its darkest to its lightest
    const behind = ["#000000", "#ffffff"];
    const drawnOnIt = [
        { fg: "foreground" },
        { fg: "on-muted", threshold: "ui" },
        { fg: "tertiary", threshold: "ui" },
        { fg: "ring", threshold: "ui" },
    ] as const;
    const pairs: TokenPair[] = [
        ...behind.flatMap((under) => [
            ...drawnOnIt.map((pair) => ({
                ...pair,
                bg: "bar-surface",
                backdrop: [under],
            })),
            // the current page's icon, on its tint
            {
                fg: "tertiary",
                bg: "tertiary/14",
                backdrop: [under, "bar-surface"],
                threshold: "ui" as const,
            },
        ]),
        ...drawnOnIt.map((pair) => ({ ...pair, bg: "layer-01" })),
        {
            fg: "tertiary",
            bg: "tertiary/14",
            backdrop: ["layer-01"],
            threshold: "ui",
        },
        // the search field shows on the solid bar only
        { fg: "border-strong-01", bg: "layer-01", threshold: "ui" },
    ];
    const variants = themes.flatMap((theme) =>
        (["light", "dark"] as const).map((mode) => ({ theme, mode })),
    );
    // the pairs as the project's own check declares them
    const declared = () =>
        ALL_TOKEN_PAIRS.filter(({ bg, backdrop }) =>
            [bg, ...(backdrop ?? [])].includes("bar-surface"),
        );

    it.each(pairs)("checks $fg on $bg over $backdrop", (pair) => {
        const floor = THRESHOLDS[pair.threshold ?? "text"];
        for (const { theme, mode } of variants) {
            const registered = matchingPairs(pair, theme);
            expect(registered.length).toBeGreaterThan(0);
            const results = validateTheme(
                createUnifiedTheme(theme, mode),
                theme,
                mode,
                registered,
            );
            for (const { ratio } of results)
                expect(ratio).toBeGreaterThanOrEqual(floor);
        }
    });

    it.each(variants)(
        "is $theme's own first layer in $mode mode, as see-through as its contrast allows",
        ({ theme, mode }) => {
            const colors = createUnifiedTheme(theme, mode);
            const surface = colors["bar-surface"];
            const solid = resolveColorStack(["layer-01"], colors);
            const opacity = Number(/, (0?\.\d+)\)$/.exec(surface)?.[1]);
            expect(surface).toBe(`rgba(${solid?.join(", ")}, ${opacity})`);

            const failing = (value: number) =>
                validateTheme(
                    {
                        ...colors,
                        "bar-surface": `rgba(${solid?.join(", ")}, ${value.toFixed(2)})`,
                    },
                    theme,
                    mode,
                    declared(),
                ).filter(({ passed }) => !passed);
            expect(failing(opacity)).toHaveLength(0);
            expect(failing(opacity - 0.01).length).toBeGreaterThan(0);
            expect(failing(opacity - 0.05).length).toBeGreaterThan(0);
        },
    );
});

it("fails a pair that reaches its floor only before a browser rounds what it blends", () => {
    const colors = createUnifiedTheme("gitlab-pajamas", "light");
    const layers = ["#000000", "bar-surface", "tertiary/14"];
    const pair: TokenPair = {
        fg: "tertiary",
        bg: "tertiary/14",
        backdrop: ["#000000", "bar-surface"],
        threshold: "ui",
    };
    const theme = { ...colors, "bar-surface": "rgba(236, 236, 239, 0.88)" };
    const icon = resolveColorStack(["tertiary"], theme);
    const tint = resolveColorStack(layers, theme);
    if (!icon || !tint) throw new Error("The icon and its tint must resolve");
    expect(getContrast(icon, tint)).toBeGreaterThanOrEqual(THRESHOLDS.ui);

    const [result] = validateTheme(theme, "gitlab-pajamas", "light", [pair]);
    expect(result?.passed).toBe(false);
    expect(result?.ratio).toBeLessThan(THRESHOLDS.ui);
});

it("skips scoped pairs outside their named themes without counting a contrast result", () => {
    const pair = {
        fg: "foreground",
        bg: "background",
        themes: ["marquee"] as const,
    };
    const included = validateTheme(
        createUnifiedTheme("marquee", "dark"),
        "marquee",
        "dark",
        [pair],
    );
    const excluded = validateTheme(
        createUnifiedTheme("ibm-carbon", "dark"),
        "ibm-carbon",
        "dark",
        [pair],
    );
    expect(included[0]?.ratio).toBeGreaterThan(4.5);
    expect(excluded[0]?.ratio).toBeNull();
    expect(excluded[0]?.reason).toMatch(/theme.*skip/i);
});

describe.each(required)("$fg on $bg ($backdrop)", (pair) => {
    for (const theme of themes.filter((name) => applicable(pair, name))) {
        it(`checks the required pair at its threshold in ${theme}`, () => {
            expect(matchingPairs(pair, theme).length).toBeGreaterThan(0);
        });
        it.each(["light", "dark"] as const)(
            `detects insufficient contrast in ${theme} %s`,
            (mode) => {
                const variant = createUnifiedTheme(theme, mode);
                const surface = resolveColorStack(
                    [...(pair.backdrop ?? ["background"]), pair.bg],
                    variant,
                );
                if (!surface) throw new Error("Required surface must resolve");
                const hex =
                    "#" +
                    surface
                        .map((channel) =>
                            Math.round(channel).toString(16).padStart(2, "0"),
                        )
                        .join("");
                const mutant = { ...variant, [pair.fg]: hex };
                const results = validateTheme(
                    mutant,
                    theme,
                    mode,
                    matchingPairs(pair, theme),
                );
                expect(
                    results.some(
                        (result) => !result.passed && result.ratio !== null,
                    ),
                ).toBe(true);
            },
        );
    }
});
