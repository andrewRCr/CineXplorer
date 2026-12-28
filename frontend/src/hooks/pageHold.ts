/** whether a dialog holds the page still. on iPhones it pins the page, which reads as a jump to the top and back */
export const isPageHeldStill = () =>
    document.body.hasAttribute("data-scroll-lock");

const isPagePinned = () =>
    isPageHeldStill() && document.body.style.position === "fixed";

const pinnedMoveListeners = new Set<() => void>();
let moveToTopOnRelease = false;

/** how far down the page is, also while a dialog pins it and the window itself reads 0 */
export function pageScrollY() {
    if (typeof window === "undefined") return 0;
    return isPagePinned()
        ? Math.max(0, -Number.parseFloat(document.body.style.top) || 0)
        : window.scrollY;
}

export function onPinnedPageMoved(moved: () => void) {
    pinnedMoveListeners.add(moved);
    return () => pinnedMoveListeners.delete(moved);
}

/**
 * takes a pinned page to its top, at once and again as the dialog lets it go. a page that isn't pinned stays where it
 * is, since a changed list scrolls that one itself.
 */
export function movePageToTop() {
    if (!isPagePinned()) return;
    if (!moveToTopOnRelease) {
        moveToTopOnRelease = true;
        const stopWaiting = onPageReleased(() => stopWaiting());
    }
    document.body.style.top = "0px";
    pinnedMoveListeners.forEach((moved) => moved());
}

/**
 * calls back as a dialog lets the page go, once it has put the page where it stays. a window that changed size
 * meanwhile can leave it somewhere else than before, with no scroll to say so.
 */
export function onPageReleased(released: () => void) {
    const observer = new MutationObserver(() => {
        if (isPageHeldStill()) return;
        // Zag restores the old offset before removing the lock attribute
        if (moveToTopOnRelease) {
            moveToTopOnRelease = false;
            window.scrollTo({ top: 0, behavior: "instant" });
        }
        released();
    });
    observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-scroll-lock"],
    });
    return () => observer.disconnect();
}
