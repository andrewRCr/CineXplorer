import { act } from "@testing-library/react";
import { onTestFinished, vi } from "vitest";

function overlaps(a: DOMRectReadOnly, b: DOMRectReadOnly) {
    return (
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top
    );
}

/** Supply scrollport and item geometry before mount, and deliver intersections only when scrolled. */
export function supplyListGeometry(
    viewports: { x?: number; y?: number },
    { stride = 100, itemSize = 90 } = {},
) {
    function axis(element: Element | null) {
        if (element?.getAttribute("role") !== "list") return undefined;
        if (element.tagName === "UL" && viewports.x !== undefined) return "x";
        if (element.tagName === "OL" && viewports.y !== undefined) return "y";
        return undefined;
    }

    const originalRect = Element.prototype.getBoundingClientRect;
    const rectSpy = vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Element) {
            const direction = axis(this);
            if (direction) {
                const viewport = viewports[direction];
                return new DOMRect(
                    10,
                    10,
                    direction === "x" ? viewport : 80,
                    direction === "y" ? viewport : 80,
                );
            }
            const list = this.parentElement;
            const itemAxis = axis(list);
            if (this.tagName === "LI" && list && itemAxis) {
                const offset =
                    itemAxis === "x" ? list.scrollLeft : list.scrollTop;
                const position =
                    10 +
                    Array.from(list.children).indexOf(this) * stride -
                    offset;
                return itemAxis === "x"
                    ? new DOMRect(position, 10, itemSize, 80)
                    : new DOMRect(10, position, 80, itemSize);
            }
            return originalRect.call(this);
        });

    const deliver = new Map<Element, () => void>();
    const observer = vi.mocked(IntersectionObserver);
    const originalObserver = observer.getMockImplementation();
    observer.mockImplementation(function (
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
    ) {
        const targets = new Set<Element>();
        const root = options?.root ?? null;
        const instance: IntersectionObserver = {
            root: root ?? null,
            rootMargin: "0px",
            scrollMargin: "0px",
            thresholds: [0],
            observe: (target) => {
                targets.add(target);
            },
            unobserve: (target) => {
                targets.delete(target);
            },
            disconnect: () => {
                targets.clear();
                if (root instanceof Element && axis(root)) deliver.delete(root);
            },
            takeRecords: () => [],
        };
        if (root instanceof Element && axis(root)) {
            deliver.set(root, () => {
                const rootBounds = root.getBoundingClientRect();
                callback(
                    Array.from(targets, (target) => {
                        const rect = target.getBoundingClientRect();
                        const isIntersecting = overlaps(rect, rootBounds);
                        return {
                            target,
                            rootBounds,
                            boundingClientRect: rect,
                            intersectionRect: isIntersecting
                                ? rect
                                : new DOMRect(),
                            intersectionRatio: Number(isIntersecting),
                            isIntersecting,
                            time: performance.now(),
                        };
                    }),
                    instance,
                );
            });
        }
        return instance;
    });
    onTestFinished(() => {
        rectSpy.mockRestore();
        if (originalObserver) observer.mockImplementation(originalObserver);
    });
    return {
        scrollTo(list: HTMLElement, offset: number) {
            act(() => {
                if (axis(list) === "x") list.scrollLeft = offset;
                else list.scrollTop = offset;
                list.dispatchEvent(new Event("scroll"));
                deliver.get(list)?.();
            });
        },
    };
}

/** Detect a control that was attached and removed in the same layout pass. */
export function watchForControlMount(label: string) {
    const selector = `[aria-label="${CSS.escape(label)}"]`;
    let mounted = false;
    function record(records: MutationRecord[]) {
        for (const { addedNodes, removedNodes } of records) {
            for (const node of [...addedNodes, ...removedNodes]) {
                if (
                    node instanceof Element &&
                    (node.matches(selector) || node.querySelector(selector))
                ) {
                    mounted = true;
                }
            }
        }
    }
    const observer = new MutationObserver(record);
    observer.observe(document.body, { childList: true, subtree: true });
    onTestFinished(() => observer.disconnect());
    return () => {
        record(observer.takeRecords());
        return mounted;
    };
}
