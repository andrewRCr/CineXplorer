import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type FocusEvent,
    type RefObject,
} from "react";
import type { MovieListItem } from "@/types/movie";
import {
    describeMovieListControl,
    matchingMovieListControl,
    neighborAfterRemoval,
    type MovieListControl,
} from "./movieListFocus";

export interface MovieListItemFocusProps {
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
}

interface ListFocus {
    id: number;
    element: HTMLElement;
    control: MovieListControl;
}

function sameIds(a: Set<number>, b: Set<number>) {
    return a.size === b.size && Array.from(a).every((id) => b.has(id));
}

/**
 * keep each item in layout and render its extra controls when visible or focused. where a notice can take focus from
 * the list, `noticeOriginRef` holds the control it came from: its item counts as focused meanwhile, and when that item
 * goes, the neighbor's control is named there instead of taking focus. `onTakeOver` hears each time a neighbor's
 * control takes over, by focus or by name, from an item that left.
 */
export function useMovieListVisibility(
    films: readonly MovieListItem[],
    listRef: RefObject<HTMLUListElement | HTMLOListElement | null>,
    keepFocusVisible?: (element: HTMLElement, index: number) => void,
    emptyFocusEl?: () => HTMLElement | null,
    noticeOriginRef?: RefObject<HTMLElement | null>,
    onTakeOver?: (leftId: number, control: HTMLElement) => void,
) {
    const [visibleIds, setVisibleIds] = useState<Set<number> | null>(null);
    const [focusedId, setFocusedId] = useState<number | null>(null);
    const focus = useRef<ListFocus | null>(null);
    const previousIds = useRef<number[]>([]);
    const pendingFocus = useRef<{
        id: number;
        leftId: number;
        item: Element;
        control: MovieListControl;
    } | null>(null);

    useLayoutEffect(() => {
        const list = listRef.current;
        const ids = films.map((film) => film.tmdb_id);
        const items = list ? Array.from(list.children) : [];
        const previous = previousIds.current;
        previousIds.current = ids;

        const current = focus.current;
        if (current) {
            if (ids.includes(current.id)) {
                // a keyed DOM move can drop focus even though the same control survives
                if (
                    document.activeElement === document.body &&
                    current.element.isConnected
                ) {
                    current.element.focus({ preventScroll: true });
                }
                const index = ids.indexOf(current.id);
                if (
                    index !== previous.indexOf(current.id) &&
                    document.activeElement === current.element
                ) {
                    keepFocusVisible?.(current.element, index);
                }
            } else {
                const next = neighborAfterRemoval(previous, ids, current.id);
                const item =
                    next === undefined ? undefined : items[ids.indexOf(next)];
                focus.current = null;
                if (
                    document.activeElement === document.body ||
                    document.activeElement === current.element ||
                    noticeOriginRef?.current === current.element
                ) {
                    if (next !== undefined && item) {
                        pendingFocus.current = {
                            id: next,
                            leftId: current.id,
                            item,
                            control: current.control,
                        };
                    } else if (ids.length === 0) {
                        emptyFocusEl?.()?.focus();
                    }
                }
                setFocusedId(pendingFocus.current?.id ?? null);
            }
        }

        if (!list) {
            setVisibleIds(null);
            return;
        }

        const idsByItem = new Map<Element, number>();
        ids.forEach((id, index) => {
            const item = items[index];
            if (item) idsByItem.set(item, id);
        });

        // the item shells establish geometry before the films are drawn
        const bounds = list.getBoundingClientRect();
        const visible = new Set<number>();
        for (const [item, id] of idsByItem) {
            const rect = item.getBoundingClientRect();
            if (
                bounds.width > 0 &&
                bounds.height > 0 &&
                rect.width > 0 &&
                rect.height > 0 &&
                rect.left < bounds.right &&
                rect.right > bounds.left &&
                rect.top < bounds.bottom &&
                rect.bottom > bounds.top
            ) {
                visible.add(id);
            }
        }
        const publish = () =>
            setVisibleIds((previous) =>
                previous && sameIds(previous, visible)
                    ? previous
                    : new Set(visible),
            );
        publish();

        // a shared edge has zero area. ask for a callback when positive overlap begins.
        const observer = new IntersectionObserver(
            (entries) => {
                for (const {
                    target,
                    isIntersecting,
                    intersectionRect,
                } of entries) {
                    const id = idsByItem.get(target);
                    if (id === undefined) continue;
                    if (
                        isIntersecting &&
                        intersectionRect.width > 0 &&
                        intersectionRect.height > 0
                    ) {
                        visible.add(id);
                    } else {
                        visible.delete(id);
                    }
                }
                publish();
            },
            { root: list, threshold: [0, Number.EPSILON] },
        );
        for (const item of items) observer.observe(item);
        return () => {
            observer.disconnect();
            observer.takeRecords();
        };
    }, [emptyFocusEl, films, keepFocusVisible, listRef, noticeOriginRef]);

    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (!pending || pending.id !== focusedId) return;
        pendingFocus.current = null;
        const element = matchingMovieListControl(pending.item, pending.control);
        if (!element) return;
        if (noticeOriginRef?.current) {
            noticeOriginRef.current = element;
            focus.current = {
                id: pending.id,
                element,
                control: describeMovieListControl(pending.item, element),
            };
        } else element.focus();
        onTakeOver?.(pending.leftId, element);
    }, [focusedId, noticeOriginRef, onTakeOver]);

    // focus can come back from a notice to a control outside the list, and the item kept for it is let go
    useEffect(() => {
        if (!noticeOriginRef) return;
        const letGo = () => {
            if (
                noticeOriginRef.current ||
                !focus.current ||
                document.activeElement === focus.current.element
            )
                return;
            focus.current = null;
            setFocusedId(null);
        };
        document.addEventListener("focusin", letGo);
        return () => document.removeEventListener("focusin", letGo);
    }, [noticeOriginRef]);

    const focusProps = useCallback(
        (id: number): MovieListItemFocusProps => ({
            onFocus(event: FocusEvent<HTMLElement>) {
                const { currentTarget, target } = event;
                focus.current = {
                    id,
                    element: target,
                    control: describeMovieListControl(currentTarget, target),
                };
                setFocusedId(id);
            },
            onBlur(event: FocusEvent<HTMLElement>) {
                const { currentTarget, relatedTarget, target } = event;
                if (currentTarget.contains(relatedTarget)) return;
                const leaving = focus.current;
                queueMicrotask(() => {
                    // wait for focus entering another control, including one in a portal
                    if (
                        focus.current !== leaving ||
                        leaving?.element !== target
                    )
                        return;
                    // a removed item is handled by the layout effect
                    if (!currentTarget.isConnected) return;
                    if (noticeOriginRef?.current === target) return;
                    focus.current = null;
                    setFocusedId(null);
                });
            },
        }),
        [noticeOriginRef],
    );
    return {
        measured: visibleIds !== null,
        isWhole: (id: number) => visibleIds?.has(id) || focusedId === id,
        focusProps,
    };
}
