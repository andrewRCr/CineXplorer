import { act } from "@testing-library/react";
import { vi } from "vitest";

type Listener = (event: MediaQueryListEvent) => void;

/**
 * supply browser media measurements where jsdom has no viewport layout. `resize` moves the viewport and tells each
 * listener whose query changed, with the event's `media` and `matches`, as a browser does.
 */
export function mockViewport(width: number, height: number, touch?: boolean) {
    let viewport = { width, height };
    // one entry per media query list: a listener can listen to several queries
    const lists: { media: string; listeners: Set<Listener> }[] = [];
    const matches = (media: string) => {
        const mins = [
            ...media.matchAll(/min-(width|height):\s*([\d.]+)(px|rem|em)/g),
        ];
        return touch !== undefined &&
            (media === "(hover: none)" || media === "(hover: hover)")
            ? media === (touch ? "(hover: none)" : "(hover: hover)")
            : media.includes("orientation")
              ? viewport.height >= viewport.width
              : mins.length > 0 &&
                mins.every(
                    ([, side, size, unit]) =>
                        viewport[side === "width" ? "width" : "height"] >=
                        Number(size) * (unit === "px" ? 1 : 16),
                );
    };
    vi.spyOn(window, "matchMedia").mockImplementation((media) => {
        const listeners = new Set<Listener>();
        lists.push({ media, listeners });
        return {
            media,
            get matches() {
                return matches(media);
            },
            onchange: null,
            addListener: vi
                .fn()
                .mockImplementation((listener: Listener) =>
                    listeners.add(listener),
                ),
            removeListener: vi
                .fn()
                .mockImplementation((listener: Listener) =>
                    listeners.delete(listener),
                ),
            addEventListener: vi
                .fn()
                .mockImplementation((_type: string, listener: Listener) =>
                    listeners.add(listener),
                ),
            removeEventListener: vi
                .fn()
                .mockImplementation((_type: string, listener: Listener) =>
                    listeners.delete(listener),
                ),
            dispatchEvent: vi.fn(),
        };
    });
    return {
        resize(nextWidth: number, nextHeight: number) {
            const before = lists.map(({ media }) => matches(media));
            viewport = { width: nextWidth, height: nextHeight };
            act(() => {
                lists.forEach(({ media, listeners }, index) => {
                    const now = matches(media);
                    if (now === before[index]) return;
                    // listeners read only the event's media and matches
                    const event = {
                        media,
                        matches: now,
                    } as MediaQueryListEvent;
                    for (const listener of listeners) listener(event);
                });
            });
        },
    };
}
