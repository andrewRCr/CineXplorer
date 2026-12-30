/**
 * field fills. in light mode a field takes the layer one step above the surface it sits on (IBM Carbon's field
 * tokens). in dark mode each field takes the color of the surface it sits on
 */
export function fieldTokens(
    mode: "light" | "dark",
    surfaces: {
        background: string;
        layer01: string;
        layer02: string;
        layer03: string;
    },
) {
    if (mode === "dark")
        return {
            "field-01": surfaces.background,
            "field-02": surfaces.layer01,
            "field-03": surfaces.layer02,
        };
    return {
        "field-01": surfaces.layer01,
        "field-02": surfaces.layer02,
        "field-03": surfaces.layer03,
    };
}
