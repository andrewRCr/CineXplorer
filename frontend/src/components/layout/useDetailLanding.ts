import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { movePosterRowToLink } from "@/components/movie/sections/usePosterScroll";
import { readBackState, type Landing } from "@/components/navigation/backSteps";

function land({ link: { id, place }, top }: Landing) {
    // only detail-page links that record a step carry these marks
    const links = `a[data-step-id="${id}"][data-step-place]`;
    const link =
        document.querySelector<HTMLAnchorElement>(
            `${links}[data-step-place="${place}"]`,
        ) ?? document.querySelector<HTMLAnchorElement>(links);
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
export function useDetailLanding(id: number, ready: boolean) {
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

    useLayoutEffect(() => {
        if (!arrival.landing) window.scrollTo(0, 0);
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
        // credit lines can remove names in successive layout effects before the first frame
        const frame = requestAnimationFrame(() => {
            finished.current = arrival;
            if (document.activeElement === document.body) land(target);
        });
        return () => cancelAnimationFrame(frame);
    }, [arrival, ready]);
}
