import { hexChannels } from "./contrast";

/**
 * the color of the bars that float over the page: a palette's own first layer, partly see-through. each palette and
 * mode takes the least opacity, from 72% up, at which everything drawn on the bars meets its contrast floor over any
 * page, which the contrast check holds it to.
 */
export function barSurface(layer01: string, percent: number) {
    const channels = hexChannels(layer01);
    if (!channels) throw new Error(`Not a hex color: ${layer01}`);
    return `rgba(${channels.join(", ")}, ${percent / 100})`;
}
