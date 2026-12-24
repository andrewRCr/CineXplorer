/** whether a dialog holds the page still. on iPhones it pins the page, which reads as a jump to the top and back */
export const isPageHeldStill = () =>
    document.body.hasAttribute("data-scroll-lock");

/**
 * calls back as a dialog lets the page go, once it has put the page where it stays. a window that changed size
 * meanwhile can leave it somewhere else than before, with no scroll to say so.
 */
export function onPageReleased(released: () => void) {
    const observer = new MutationObserver(() => {
        if (!isPageHeldStill()) released();
    });
    observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-scroll-lock"],
    });
    return () => observer.disconnect();
}
