import { hexChannels } from "./contrast";

/** overlays for primary-colored text on a secondary action's page or dialog surface */
export function secondaryButtonFills(
    primary: string,
    hover = 0.08,
    pressed = 0.12,
) {
    const channels = hexChannels(primary);
    if (!channels)
        throw new Error("Secondary buttons require a hex primary color");
    const rgb = channels.join(", ");
    return {
        "button-secondary-hover": `rgba(${rgb}, ${hover})`,
        "button-secondary-pressed": `rgba(${rgb}, ${pressed})`,
    };
}
