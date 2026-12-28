import { act } from "@testing-library/react";
import { expect, vi } from "vitest";

/**
 * run a notice's clock by hand, leaving user events and MSW on real timers. a notice is created at time zero and is
 * in the document before it shows.
 */
export function holdToastClock() {
    const frames = new Map<number, FrameRequestCallback>();
    let now = 0;
    let nextFrame = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
        (callback) => {
            frames.set(++nextFrame, callback);
            return nextFrame;
        },
    );
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => {
        frames.delete(id);
    });
    const frameAt = async (time: number) => {
        now = time;
        const pending = [...frames];
        await act(async () => {
            for (const [id, callback] of pending) {
                if (frames.delete(id)) callback(time);
            }
        });
    };
    return {
        /** the notice is still open a moment before this time and leaves at it */
        async expectToLast(notice: HTMLElement, duration: number) {
            await frameAt(duration - 1);
            expect(notice).toHaveAttribute("data-state", "open");
            await frameAt(duration);
            expect(notice).toHaveAttribute("data-state", "closed");
        },
    };
}
