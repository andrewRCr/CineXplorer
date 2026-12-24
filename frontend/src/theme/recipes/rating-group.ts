import { defineSlotRecipe } from "@chakra-ui/react";
import { ratingGroupAnatomy } from "@chakra-ui/react/anatomy";

export const ratingGroupRecipe = defineSlotRecipe({
    slots: ratingGroupAnatomy.keys(),
    base: {
        itemIndicator: {
            // an empty star is an outline, whose points reach past its box. the icon sets a fill of its own that this
            // can't replace, so the shape inside it goes without.
            "& [data-bg]": {
                color: "border-strong-01",
                strokeWidth: "1.6px",
                overflow: "visible",
                "& path": { fill: "none" },
            },
            "&[data-highlighted]:not([data-half])": {
                "& [data-bg]": { visibility: "hidden" },
                "& [data-fg]": { color: "imdb-gold" },
            },
            "&[data-half]": { "& [data-fg]": { color: "imdb-gold" } },
        },
    },
});
