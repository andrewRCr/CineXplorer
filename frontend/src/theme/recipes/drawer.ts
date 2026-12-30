import { defineSlotRecipe } from "@chakra-ui/react";
import { drawerAnatomy } from "@chakra-ui/react/anatomy";

/**
 * how far a bottom sheet runs on under the window's foot, past the tallest bar an iPhone's browser floats there. the
 * bar is as tall at every text size
 */
const underFoot = "200px";
const holderHeight = `calc(100dvh + ${underFoot})`;
const wholeSheet = `calc(100% + ${underFoot})`;

/**
 * drawer recipe override
 *
 * draws the backdrop in the theme's `backdrop` role rather than Chakra's fixed `blackAlpha.500`.
 * a closing sheet leaves with its backdrop. Chakra's takes twice as long and creeps at its end.
 * a bottom sheet, its holder and its backdrop run on under the window's foot. Safari fills the area behind its bottom
 * bar with the color of what is fixed there, and drops it only once that has left the page. it takes no color from a
 * layer clearly taller than the window, so the sheet itself is what shows there, and it goes as the sheet goes.
 * slots come from Chakra's anatomy because configured slot lists merge with Chakra's by position.
 */
export const drawerRecipe = defineSlotRecipe({
    slots: drawerAnatomy.keys(),
    base: {
        backdrop: { bg: "backdrop" },
        content: {
            _closed: {
                animationDuration: "moderate",
                animationTimingFunction: "ease-in",
            },
        },
    },
    variants: {
        placement: {
            bottom: {
                backdrop: {
                    h: holderHeight,
                    // an empty see-through layer counts as dimming, whose color Safari takes at any height
                    _after: { content: '""' },
                },
                positioner: { height: holderHeight, paddingBottom: underFoot },
                content: {
                    _after: {
                        content: '""',
                        position: "absolute",
                        insetInline: 0,
                        top: "100%",
                        height: underFoot,
                        bg: "inherit",
                    },
                    "--slide-from-bottom-distance": wholeSheet,
                    "--slide-to-bottom-distance": wholeSheet,
                    _open: { animationName: "slide-from-bottom, fade-in" },
                    _closed: { animationName: "slide-to-bottom, fade-out" },
                },
            },
        },
    },
});
