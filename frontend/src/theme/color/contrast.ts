export type RGB = [number, number, number];

/** the red, green and blue of a hex color */
export function hexChannels(value: unknown): RGB | undefined {
    if (typeof value !== "string") return undefined;
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
    if (!match?.[1]) return undefined;
    const hex =
        match[1].length === 3
            ? [...match[1]].map((digit) => digit + digit).join("")
            : match[1];
    return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
    ];
}

function parseColor(value: unknown): { rgb: RGB; opacity: number } | undefined {
    if (typeof value !== "string") return undefined;
    const hex = hexChannels(value);
    if (hex) return { rgb: hex, opacity: 1 };

    const rgba =
        /^rgba\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d*\.?\d+)\s*\)$/i.exec(
            value,
        );
    if (!rgba) return undefined;
    const rgb: RGB = [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])];
    const opacity = Number(rgba[4]);
    if (rgb.some((channel) => channel > 255) || opacity > 1) return undefined;
    return { rgb, opacity };
}

/**
 * resolve semantic tokens and literal colors in bottom-to-top painting order. blends keep their fractions unless
 * `rounded`, which rounds each channel down, as a browser can when it draws one layer on another.
 */
export function resolveColorStack(
    layers: readonly string[],
    theme: object,
    { rounded = false } = {},
): RGB | undefined {
    const keep = (channel: number) => (rounded ? Math.floor(channel) : channel);
    let background = hexChannels(Reflect.get(theme, "background"));
    for (const layer of layers) {
        const match = /^([^/]+)(?:\/(\d+(?:\.\d+)?))?$/.exec(layer);
        if (!match?.[1]) return undefined;
        const color =
            parseColor(match[1]) ?? parseColor(Reflect.get(theme, match[1]));
        if (!color) return undefined;
        const layerOpacity =
            match[2] === undefined ? 1 : Number(match[2]) / 100;
        if (layerOpacity > 1) return undefined;
        const opacity = color.opacity * layerOpacity;
        if (opacity === 1) {
            background = color.rgb;
        } else {
            if (!background) return undefined;
            background = [
                keep(color.rgb[0] * opacity + background[0] * (1 - opacity)),
                keep(color.rgb[1] * opacity + background[1] * (1 - opacity)),
                keep(color.rgb[2] * opacity + background[2] * (1 - opacity)),
            ];
        }
    }
    return layers.length ? background : undefined;
}
