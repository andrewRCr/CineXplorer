import type { Locator } from "@playwright/test";

function luminance(color: number[]) {
    const [red, green, blue] = color.slice(0, 3).map((channel) => {
        const srgb = channel / 255;
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** the contrast ratio of two colors, given by their red, green and blue from 0 to 255 */
export function contrast(first: number[], second: number[]) {
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** the least contrast a spinner's turning arc has with what is drawn behind it, anywhere on its way round */
export async function spinnerContrast(spinner: Locator) {
    const { color, clip, reach } = await spinner.evaluate((ring) => {
        const { left, top, right, bottom } = ring.getBoundingClientRect();
        const { borderTopColor, borderTopWidth } = getComputedStyle(ring);
        const size = ring instanceof HTMLElement ? ring.offsetWidth : 0;
        return {
            color: borderTopColor,
            // to the middle of the arc's own width
            reach: (size - parseFloat(borderTopWidth)) / 2,
            clip: {
                x: Math.round((left + right - size) / 2),
                y: Math.round((top + bottom - size) / 2),
                width: size,
                height: size,
            },
        };
    });
    const arc = (shown: boolean) =>
        spinner.evaluate((ring, shown) => {
            if (ring instanceof HTMLElement)
                ring.style.borderColor = shown ? "" : "transparent";
        }, shown);
    await arc(false);
    const picture = await spinner.page().screenshot({ clip });
    await arc(true);
    const { drawn, behind } = await spinner.evaluate(
        async (_, { color, picture, reach }) => {
            const bytes = Uint8Array.from(atob(picture), (byte) =>
                byte.charCodeAt(0),
            );
            const image = await createImageBitmap(new Blob([bytes]));
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = image.width;
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Missing canvas");
            const at = (x: number, y: number) => [
                ...context.getImageData(Math.floor(x), Math.floor(y), 1, 1)
                    .data,
            ];
            context.fillStyle = color;
            context.fillRect(0, 0, 1, 1);
            const drawn = at(0, 0);
            context.drawImage(image, 0, 0);
            const middle = image.width / 2;
            const behind = Array.from({ length: 36 }, (_, step) => {
                const angle = (step * Math.PI) / 18;
                return at(
                    middle + reach * Math.cos(angle),
                    middle + reach * Math.sin(angle),
                );
            });
            return { drawn, behind };
        },
        { color, picture: picture.toString("base64"), reach },
    );
    return Math.min(...behind.map((color) => contrast(drawn, color)));
}
