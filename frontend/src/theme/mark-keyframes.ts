import { defineKeyframes } from "@chakra-ui/react";

/** a mark filling in as it is pressed, and the badge that shows it on its poster once the menu has closed */
export const markKeyframes = defineKeyframes({
    "mark-pop": {
        from: { transform: "scale(0.6)" },
        "55%": { transform: "scale(1.25)" },
        to: { transform: "scale(1)" },
    },
    "mark-badge": {
        from: { opacity: 0, scale: "0.7" },
        "15%": { opacity: 1, scale: "1.06" },
        "25%, 75%": { opacity: 1, scale: "1" },
        to: { opacity: 0, scale: "1" },
    },
});
