import { expect } from "vitest";
import { expectResolvedColor } from "./theme-styles";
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
