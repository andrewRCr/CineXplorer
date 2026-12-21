import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import {
    keepFocusInView,
    keepPageFocusInView,
} from "@/components/core/keepFocusInView";

let control: HTMLButtonElement;
let scrollIntoView: ReturnType<
    typeof vi.fn<(options?: ScrollIntoViewOptions) => void>
>;

/** places the control in the window, from its top to its foot */
function place(top: number, bottom: number) {
    vi.spyOn(control, "getBoundingClientRect").mockReturnValue(
        DOMRect.fromRect({ y: top, height: bottom - top, width: 100 }),
    );
}

/** lets the given number of frames pass */
function frames(count: number) {
    vi.advanceTimersByTime(count * 16);
}

beforeEach(() => {
    vi.useFakeTimers({
        toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
    control = document.createElement("button");
    document.body.append(control);
    scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();
    control.scrollIntoView = scrollIntoView;
    control.focus();
    place(100, 148);
});

afterEach(() => {
    control.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it("brings the control just into view when the page carries part of it out", () => {
    keepFocusInView(control);

    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    place(window.innerHeight - 20, window.innerHeight + 28);
    frames(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
});

it("counts the control's top scroll margin as covered, as a sticky bar covers it", () => {
    control.style.scrollMarginTop = "73px";
    keepFocusInView(control);

    place(80, 128);
    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    place(40, 88);
    frames(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
});

it.each([
    ["a key", () => fireEvent.keyDown(window, { key: "PageDown" })],
    ["a press", () => fireEvent.pointerDown(window)],
    ["a touch", () => fireEvent.touchStart(window)],
    ["the wheel", () => fireEvent.wheel(window)],
    ["focus moving on", () => control.blur()],
])("stops watching at %s", (_, act) => {
    keepFocusInView(control);
    frames(1);

    act();
    place(-60, -12);
    frames(3);
    expect(scrollIntoView).not.toHaveBeenCalled();
});

it("leaves a control less than a pixel short of its margin where it is, as the window scrolls by whole pixels", () => {
    control.style.scrollMarginTop = "73px";
    control.focus();
    keepFocusInView(control);

    place(72.996, 120.996);
    frames(3);
    expect(scrollIntoView).not.toHaveBeenCalled();
});

it("stops watching once the page has had its frames to settle", () => {
    keepFocusInView(control);

    frames(59);
    place(-60, -12);
    frames(1);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    frames(3);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
});

/** wraps the control in a box that scrolls its content, showing it from its top to its foot in the window */
function scrollingBox(top: number, bottom: number) {
    const box = document.createElement("div");
    box.style.overflowY = "auto";
    document.body.append(box);
    box.append(control);
    control.focus();
    vi.spyOn(box, "getBoundingClientRect").mockReturnValue(
        DOMRect.fromRect({ y: top, height: bottom - top, width: 360 }),
    );
    vi.spyOn(box, "clientHeight", "get").mockReturnValue(bottom - top);
    return box;
}

it("scrolls a box that clips the control inside the window to show it and its ring, leaving the window be", () => {
    const box = scrollingBox(67, 154);
    control.style.scrollMarginTop = "4px";
    control.style.scrollMarginBottom = "4px";
    keepFocusInView(control);

    place(80, 148);
    frames(2);
    expect(box.scrollTop).toBe(0);
    place(156, 213);
    frames(1);
    // its foot and ring to the box's foot
    expect(box.scrollTop).toBe(213 + 4 - 154);
    place(90, 152);
    frames(1);
    expect(box.scrollTop).toBe(213 + 4 - 154 + 2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    box.remove();
});

it("leaves the window where it is for a control in a layer fixed in it", () => {
    const layer = document.createElement("div");
    layer.style.position = "fixed";
    document.body.append(layer);
    layer.append(control);
    control.focus();
    keepFocusInView(control);

    place(window.innerHeight + 10, window.innerHeight + 58);
    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    layer.remove();
});

it("leaves the window where it is for a control in a dialog, which places itself in the window", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.style.position = "absolute";
    document.body.append(dialog);
    dialog.append(control);
    control.focus();
    keepFocusInView(control);

    // held far above the window until it is placed beside what opened it
    place(-1054, -1000);
    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    dialog.remove();
});

it("keeps whatever takes focus in the page in view while it settles, leaving focus outside alone", () => {
    const page = document.createElement("main");
    const handedTo = document.createElement("button");
    const reveal = vi.fn<(options?: ScrollIntoViewOptions) => void>();
    handedTo.scrollIntoView = reveal;
    page.append(handedTo);
    document.body.append(page);
    // focus outside the page, out of view, stays where it is
    place(-60, -12);
    keepPageFocusInView(page);

    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    handedTo.focus();
    vi.spyOn(handedTo, "getBoundingClientRect").mockReturnValue(
        DOMRect.fromRect({
            y: window.innerHeight + 10,
            height: 48,
            width: 100,
        }),
    );
    frames(1);
    expect(reveal).toHaveBeenCalledWith({ block: "nearest" });
    page.remove();
});

it("stops following the page's focus at the visitor's own input", () => {
    const page = document.createElement("main");
    page.append(control);
    document.body.append(page);
    control.focus();
    keepPageFocusInView(page);
    frames(1);

    fireEvent.keyDown(window, { key: "PageDown" });
    place(-60, -12);
    frames(3);
    expect(scrollIntoView).not.toHaveBeenCalled();
    page.remove();
});
