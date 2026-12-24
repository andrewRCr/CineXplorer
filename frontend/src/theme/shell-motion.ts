import type { SystemStyleObject } from "@chakra-ui/react";

/** how the bars around the page move as they hide and show, all together; at once where less motion is asked for */
export const shellMotion: SystemStyleObject = {
    transitionDuration: "240ms",
    transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
    _motionReduce: { transition: "none" },
};

/** the fade in of what a move leaves behind, in the same time as the move */
export const shellFadeIn: SystemStyleObject = {
    animation: "fade-in 240ms cubic-bezier(0.2, 0, 0, 1)",
    _motionReduce: { animation: "none" },
};
