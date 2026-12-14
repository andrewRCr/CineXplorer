/** field fills: each field takes the layer one step above the surface it sits on (IBM Carbon's field tokens) */
export function fieldTokens(surfaces: {
    background: string;
    layer01: string;
    layer02: string;
    layer03: string;
    popover: string;
}) {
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
