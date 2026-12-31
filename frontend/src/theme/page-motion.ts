import { shellMotionEasing } from "./shell-motion";

/** how long what is new on a page takes to appear, in milliseconds: the page, a pressed poster on its way, a picture */
export const pageMotion = {
    pageFade: { duration: 200, easing: "ease-out" },
    posterTravel: { duration: 240, easing: shellMotionEasing },
    pictureFade: { duration: 400, easing: "ease-out" },
};

export function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
