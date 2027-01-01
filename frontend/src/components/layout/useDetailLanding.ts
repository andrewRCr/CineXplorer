import {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { movePosterRowToLink } from "@/components/movie/sections/usePosterScroll";
import {
    readBackState,
    type StepPlace,
} from "@/components/navigation/backSteps";
import { scrollToPageTop } from "./usePageWait";

/** draws a link the page hasn't drawn yet, and says whether it could. `top` is where in the window the link belongs */
export type PrepareLanding = (
    place: StepPlace,
    id: number,
    top: number,
) => boolean;

function findLink(id: number, place?: StepPlace) {
    // only detail-page links that record a step carry these marks
    return document.querySelector<HTMLAnchorElement>(
        `a[data-step-id="${id}"]${place ? `[data-step-place="${place}"]` : "[data-step-place]"}`,
    );
}

function land(link: HTMLAnchorElement | null, top: number) {
    if (!link) {
        window.scrollTo(0, 0);
        return;
    }

    movePosterRowToLink(link);
    const bounds = link.getBoundingClientRect();
    const style = getComputedStyle(link);
    const minTop = parseFloat(style.scrollMarginTop) || 0;
    const maxTop =
        window.innerHeight -
        bounds.height -
        (parseFloat(style.scrollMarginBottom) || 0);
    const visibleTop = Math.max(minTop, Math.min(top, maxTop));
    window.scrollTo({
        top: window.scrollY + bounds.top - visibleTop,
        behavior: "instant",
    });
    link.focus({ preventScroll: true });
}

/** spend the incoming landing once, after the detail page's first layout has settled */
export function useDetailLanding(
    id: number,
    ready: boolean,
    prepare?: PrepareLanding,
) {
    const location = useLocation();
    const navigate = useNavigate();
    const { landing, steps } = readBackState(location.state);
    const [arrival, setArrival] = useState(() => ({
        id,
        key: location.key,
        landing,
    }));
    if (
        !Object.is(id, arrival.id) ||
        (landing && arrival.key !== location.key)
    ) {
        setArrival({ id, key: location.key, landing });
    }

    const standAtTop = useEffectEvent(() => {
        if (!ready || !arrival.landing) scrollToPageTop(location.pathname);
    });

    // focus can be back on the body by the time the page is ready, so its moves are watched as they happen
    const focusMovedFor = useRef<typeof arrival | null>(null);
    useLayoutEffect(() => {
        standAtTop();
        if (!arrival.landing) return;
        const recordMove = () => {
            focusMovedFor.current = arrival;
        };
        document.addEventListener("focusin", recordMove);
        return () => document.removeEventListener("focusin", recordMove);
    }, [arrival]);

    const consumed = useRef<string | null>(null);
    // wait for the router's navigation subscription before replacing the entry
    useEffect(() => {
        if (
            !arrival.landing ||
            location.key !== arrival.key ||
            consumed.current === arrival.key
        )
            return;
        consumed.current = arrival.key;
        const { pathname, search, hash } = location;
        void navigate(
            { pathname, search, hash },
            { replace: true, state: { steps } },
        );
    }, [arrival, location, navigate, steps]);

    const finished = useRef<typeof arrival | null>(null);
    useEffect(() => {
        const target = arrival.landing;
        if (!ready || !target || finished.current === arrival) return;
        const {
            link: { id, place },
            top,
        } = target;
        const bestLink = () => findLink(id, place) ?? findLink(id);
        const focusStayed = () =>
            focusMovedFor.current !== arrival &&
            document.activeElement === document.body;
        // an out-of-window height can leave the target row undrawn
        const rowTop = Math.max(0, Math.min(top, window.innerHeight - 1));
        let frame: number;

        const finish = () => {
            finished.current = arrival;
            if (focusStayed()) land(bestLink(), top);
        };
        const tryFallback = () => {
            if (
                focusStayed() &&
                place !== "films" &&
                !bestLink() &&
                prepare?.("films", id, rowTop)
            ) {
                frame = requestAnimationFrame(finish);
            } else {
                finish();
            }
        };
        // credit lines can remove names in successive layout effects before the first frame
        frame = requestAnimationFrame(() => {
            if (
                focusStayed() &&
                !findLink(id, place) &&
                prepare?.(place, id, rowTop)
            ) {
                // the grid virtualizer draws the row when it sees the scroll before the next frame
                frame = requestAnimationFrame(tryFallback);
            } else {
                tryFallback();
            }
        });
        return () => cancelAnimationFrame(frame);
    }, [arrival, prepare, ready]);
}
