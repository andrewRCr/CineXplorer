import { useSyncExternalStore } from "react";
import { isPageHeldStill, onPageReleased } from "./pageHold";

function subscribe(changed: () => void) {
    window.addEventListener("scroll", changed, { passive: true });
    const stopWaiting = onPageReleased(changed);
    return () => {
        window.removeEventListener("scroll", changed);
        stopWaiting();
    };
}

let isAtTop = true;
// a page a dialog holds still keeps its answer, since on iPhones it then reads as its top
const read = () => {
    if (!isPageHeldStill()) isAtTop = window.scrollY <= 0;
    return isAtTop;
};

/** whether the page is at its very top, or pulled past it, with nothing scrolled behind the top bar */
export const useIsPageAtTop = () => useSyncExternalStore(subscribe, read);
