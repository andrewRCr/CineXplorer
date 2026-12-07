/** Give a jsdom list fixed-size items, a bounded scroll offset and pointer capture. */
export function supplyDragGeometry(
    list: HTMLElement,
    axis: "x" | "y",
    { stride = 100, viewport = 300, start = 0 } = {},
) {
    const horizontal = axis === "x";
    const scroll = horizontal ? "scrollLeft" : "scrollTop";
    const clientSize = horizontal ? "clientWidth" : "clientHeight";
    const scrollSize = horizontal ? "scrollWidth" : "scrollHeight";
    Object.defineProperties(list, {
        [clientSize]: { configurable: true, value: viewport },
        [scrollSize]: {
            configurable: true,
            get: () => list.children.length * stride,
        },
    });
    let offset = start;
    Object.defineProperty(list, scroll, {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
            offset = Math.max(
                0,
                Math.min(list[scrollSize] - list[clientSize], value),
            );
        },
    });
    list.getBoundingClientRect = () =>
        new DOMRect(
            10,
            10,
            horizontal ? viewport : 80,
            horizontal ? 80 : viewport,
        );
    Array.from(list.children).forEach((item, index) => {
        item.getBoundingClientRect = () => {
            const position = 10 + index * stride - offset;
            return horizontal
                ? new DOMRect(position, 10, stride - 10, 80)
                : new DOMRect(10, position, 80, stride - 10);
        };
    });

    const captures = new Set<number>();
    list.setPointerCapture = (id) => {
        captures.add(id);
    };
    list.hasPointerCapture = (id) => captures.has(id);
    list.releasePointerCapture = (id) => {
        captures.delete(id);
    };
}

export function dragPoint(
    axis: "x" | "y",
    point: number,
    pointerType = "mouse",
    pointerId = 1,
    cross = 30,
): PointerEventInit {
    return {
        clientX: axis === "x" ? point : cross,
        clientY: axis === "x" ? cross : point,
        pointerId,
        pointerType,
    };
}
