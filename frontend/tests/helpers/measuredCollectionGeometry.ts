import { vi } from "vitest";

/** native-like geometry with row measurements that can be unavailable on return */
export function measuredCollectionGeometry(
    // a controllable delivery boundary lets tests finish measuring before observing scroll
    scheduleMeasurement: (deliver: () => void) => void = queueMicrotask,
    rowHeight = 300,
) {
    let measurable = true;
    let gridTop = 0;
    const pageObservers = new Set<(blockSize: number) => void>();
    class MeasuredRowsObserver implements ResizeObserver {
        private targets = new Set<Element>();
        private notifyPage = (blockSize: number) =>
            this.deliver(document.body, blockSize);

        constructor(private callback: ResizeObserverCallback) {}
        private deliver(target: Element, blockSize: number) {
            const size = { blockSize, inlineSize: 374 };
            this.callback(
                [
                    {
                        target,
                        borderBoxSize: [size],
                        contentBoxSize: [size],
                        devicePixelContentBoxSize: [size],
                        contentRect: target.getBoundingClientRect(),
                    },
                ],
                this,
            );
        }
        observe(target: Element) {
            this.targets.add(target);
            if (target === document.body) pageObservers.add(this.notifyPage);
            // the real virtualizer waits for ResizeObserver while the visitor scrolls
            if (
                !(target instanceof HTMLElement) ||
                !target.hasAttribute("data-index")
            )
                return;
            scheduleMeasurement(() => {
                if (!this.targets.has(target) || !measurable) return;
                this.deliver(target, rowHeight);
            });
        }
        unobserve(target: Element) {
            this.targets.delete(target);
            if (target === document.body) pageObservers.delete(this.notifyPage);
        }
        disconnect() {
            this.targets.clear();
            pageObservers.delete(this.notifyPage);
        }
    }
    vi.stubGlobal("ResizeObserver", MeasuredRowsObserver);
    // keep viewport coordinates consistent with the grid's document position
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        () => new DOMRect(0, gridTop - window.scrollY, 374, 0),
    );
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
        function (this: HTMLElement) {
            return this.hasAttribute("data-index") && measurable
                ? rowHeight
                : 0;
        },
    );
    vi.spyOn(window, "scrollTo").mockImplementation(
        (value: number | ScrollToOptions, y?: number) => {
            const top = typeof value === "number" ? (y ?? 0) : (value.top ?? 0);
            const changed = top !== window.scrollY;
            Object.defineProperty(window, "scrollY", {
                configurable: true,
                value: top,
            });
            Object.defineProperty(window, "pageYOffset", {
                configurable: true,
                value: top,
            });
            if (changed)
                queueMicrotask(() => window.dispatchEvent(new Event("scroll")));
        },
    );
    return {
        resizePageAboveGrid: (height: number) => {
            gridTop = height;
            for (const notify of pageObservers)
                scheduleMeasurement(() => {
                    if (pageObservers.has(notify)) notify(height);
                });
        },
        stopMeasuring: () => {
            measurable = false;
        },
    };
}
