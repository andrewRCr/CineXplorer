import type { SystemStyleObject } from "@chakra-ui/react";

const frost = "blur(18px) saturate(1.5)";

/**
 * the surface of a bar that floats over the page: see-through over a blur of what is behind it, and solid where the
 * browser can't blur or the visitor asks for less transparency
 */
export const barSurface: SystemStyleObject = {
    bg: "layer-01",
    "@supports (backdrop-filter: blur(0))": {
        bg: "bar-surface",
        backdropFilter: frost,
        // asked this way round because Safari doesn't know the setting, and a query for its absence never matches there
        "@media (prefers-reduced-transparency: reduce)": {
            bg: "layer-01",
            backdropFilter: "none",
        },
    },
};
