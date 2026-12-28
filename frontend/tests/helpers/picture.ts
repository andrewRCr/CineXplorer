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
