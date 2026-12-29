import { useEffect } from "react";
import { setNoticeObstacle, type NoticeObstacle } from "./noticePlacement";

/** the open sheet's place, at the window's foot, all of it controls; its backdrop holds the page, bar and all */
export function sheetPlace(sheet: HTMLElement) {
    const controls = {
        top: window.innerHeight - sheet.offsetHeight,
        bottom: window.innerHeight,
    };
    return { controls, opener: null, modal: true };
}

/** the open menu's place and the button that opened it, which notices clear with it where they can */
export function menuPlace(menu: HTMLElement, button: HTMLElement | null) {
    const { top, bottom } = menu.getBoundingClientRect();
    const opener = button?.getBoundingClientRect();
    return {
        controls: { top, bottom },
        opener: opener ? { top: opener.top, bottom: opener.bottom } : null,
        modal: false,
    };
}

/** while the pop-up is open, it tells the notices where it sits, so they keep clear of its controls */
export function usePlaceForNotices(
    popup: HTMLElement | null,
    place: (popup: HTMLElement) => Omit<NoticeObstacle, "window">,
) {
    useEffect(() => {
        if (!popup) return;
        const measure = () =>
            setNoticeObstacle({ ...place(popup), window: window.innerHeight });
        measure();
        const resized = new ResizeObserver(measure);
        resized.observe(popup);
        // the menu is placed again as the page scrolls and its button moves, and the button with it
        const placed = new MutationObserver(measure);
        placed.observe(popup, { attributeFilter: ["style"] });
        window.addEventListener("resize", measure);
        return () => {
            resized.disconnect();
            placed.disconnect();
            window.removeEventListener("resize", measure);
            setNoticeObstacle(null);
        };
    }, [popup, place]);
}
