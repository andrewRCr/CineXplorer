import {
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
    type FocusEvent,
    type RefObject,
} from "react";
import type { MovieListItem } from "@/types/movie";

const controls = (item: Element) =>
    Array.from(item.querySelectorAll<HTMLElement>("a[href], input, button"));

export interface MovieListItemFocusProps {
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
}

interface ListFocus {
    id: number;
    element: HTMLElement;
    controlIndex: number;
}

function sameIds(a: Set<number>, b: Set<number>) {
    return a.size === b.size && Array.from(a).every((id) => b.has(id));
}

/** Keep each item in layout and render its extra controls when visible or focused. */
export function useMovieListVisibility(
    films: readonly MovieListItem[],
    listRef: RefObject<HTMLUListElement | HTMLOListElement | null>,
) {
    const [visibleIds, setVisibleIds] = useState<Set<number> | null>(null);
    const [focusedId, setFocusedId] = useState<number | null>(null);
    const focus = useRef<ListFocus | null>(null);
    const previousIds = useRef<number[]>([]);
    const pendingFocus = useRef<{
        id: number;
        item: Element;
        controlIndex: number;
    } | null>(null);

    useLayoutEffect(() => {
        const list = listRef.current;
        if (!list) return;

        const ids = films.map((film) => film.tmdb_id);
        const items = Array.from(list.children);
        const idsByItem = new Map<Element, number>();
        ids.forEach((id, index) => {
            const item = items[index];
            if (item) idsByItem.set(item, id);
        });
        const previous = previousIds.current;
        previousIds.current = ids;

        const current = focus.current;
        if (current) {
            if (ids.includes(current.id)) {
                // A keyed DOM move can drop focus even though the same control survives.
                if (
                    document.activeElement === document.body &&
                    current.element.isConnected
                ) {
                    current.element.focus({ preventScroll: true });
                }
            } else {
                const index = previous.indexOf(current.id);
                const neighbors = [
                    ...previous.slice(index + 1),
                    ...previous.slice(0, index).reverse(),
                ];
                const next = neighbors.find((id) => ids.includes(id));
                const item =
                    next === undefined ? undefined : items[ids.indexOf(next)];
                focus.current = null;
                if (next !== undefined && item) {
                    pendingFocus.current = {
                        id: next,
                        item,
                        controlIndex: current.controlIndex,
                    };
                }
                setFocusedId(next ?? null);
            }
        }

        // The item shells establish geometry before the films are drawn.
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

        // A shared edge has zero area. Ask for a callback when positive overlap begins.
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
    }, [films, listRef]);

    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (!pending || pending.id !== focusedId) return;
        pendingFocus.current = null;
        const candidates = controls(pending.item);
        (candidates[pending.controlIndex] ?? candidates[0])?.focus();
    }, [focusedId]);

    const focusProps = useCallback(
        (id: number): MovieListItemFocusProps => ({
            onFocus(event: FocusEvent<HTMLElement>) {
                const { currentTarget, target } = event;
                const index = controls(currentTarget).indexOf(target);
                // React focus events also bubble from a card's portaled menu.
                const controlIndex =
                    index === -1 && focus.current?.id === id
                        ? focus.current.controlIndex
                        : index;
                focus.current = { id, element: target, controlIndex };
                setFocusedId(id);
            },
            onBlur(event: FocusEvent<HTMLElement>) {
                const { currentTarget, relatedTarget, target } = event;
                if (currentTarget.contains(relatedTarget)) return;
                const leaving = focus.current;
                queueMicrotask(() => {
                    // Wait for focus entering another control, including one in a portal.
                    if (
                        focus.current !== leaving ||
                        leaving?.element !== target
                    )
                        return;
                    // A removed item is handled by the layout effect.
                    if (!currentTarget.isConnected) return;
                    focus.current = null;
                    setFocusedId(null);
                });
            },
        }),
        [],
    );
    return {
        measured: visibleIds !== null,
        isWhole: (id: number) => visibleIds?.has(id) || focusedId === id,
        focusProps,
    };
}
