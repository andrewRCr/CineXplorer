/** the fill a field takes on each surface: the layer one step above it */
export type FieldFill = "field-01" | "field-02" | "field-03" | "field-popover";

/** each fill's border at rest, and the stronger one a hovered field takes */
export const fieldBorder = {
    "field-01": { rest: "border-strong-01", hover: "border-strong-02" },
    "field-02": { rest: "border-strong-02", hover: "border-strong-03" },
    "field-03": { rest: "border-strong-03", hover: "border-strong-03" },
    "field-popover": { rest: "border-strong-03", hover: "border-strong-03" },
} as const satisfies Record<FieldFill, { rest: string; hover: string }>;

/** a hovered field keeps its fill under the tertiary hover tint */
export function fieldHover(fill: FieldFill) {
    return `color-mix(in srgb, var(--chakra-colors-tertiary) 8%, var(--chakra-colors-${fill}))`;
}
