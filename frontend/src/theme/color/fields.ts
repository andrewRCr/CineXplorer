/**
 * field fills. in light mode a field takes the layer one step above the surface it sits on (IBM Carbon's field
 * tokens). dark mode keeps its see-through fields: each takes the color of the surface it sits on, and the pop-up's
 * field the page color
 */
export function fieldTokens(
    mode: "light" | "dark",
    surfaces: {
        background: string;
        layer01: string;
        layer02: string;
        layer03: string;
        popover: string;
    },
) {
    if (mode === "dark")
        return {
            "field-01": surfaces.background,
            "field-02": surfaces.layer01,
            "field-03": surfaces.layer02,
            "field-popover": surfaces.background,
        };
    return {
        "field-01": surfaces.layer01,
        "field-02": surfaces.layer02,
        "field-03": surfaces.layer03,
        "field-popover":
            surfaces.popover === surfaces.background
                ? surfaces.layer01
                : surfaces.layer03,
    };
}
