import { expect } from "vitest";
import { expectResolvedColor, resolveTokenStyle } from "./theme-styles";
import { fireEvent } from "@testing-library/react";

/** report a load that jsdom cannot perform, with the browser's pick if supplied */
export function loadPicture(image: HTMLElement, currentSrc?: string) {
    if (currentSrc !== undefined) {
        Object.defineProperty(image, "currentSrc", {
            configurable: true,
            value: currentSrc,
        });
    }
    fireEvent.load(image);
}

/** find the frame of a named or decorative picture */
export function pictureBox(image: HTMLElement) {
    const box = (image.closest("picture") ?? image).parentElement;
    if (!box) throw new Error("Expected a picture box");
    return box;
}

/** a picture's box keeps the room its tokens give it, whatever is in it */
export function expectPictureSize(box: Element, width: string, height: string) {
    for (const [property, size] of [
        ["width", width],
        ["height", height],
    ] as const) {
        const token = `var(--chakra-sizes-${size})`;
        const expected = resolveTokenStyle(box, property, token);
        expect(expected).toMatch(/^\d+(?:\.\d+)?(?:rem|px)$/);
        expect(getComputedStyle(box).getPropertyValue(property)).toBe(expected);
    }
}

export function expectWaitingPicture(image: HTMLElement, color = "layer-02") {
    expect(image).toHaveStyle({ opacity: "0" });
    const box = pictureBox(image);
    expectResolvedColor(
        box,
        "background-color",
        `var(--chakra-colors-${color})`,
    );
    return box;
}
