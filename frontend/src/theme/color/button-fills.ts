import { hexChannels } from "./contrast";

/** label and interaction fills for a secondary action on a page or dialog surface */
export function secondaryButtonColors(
    primary: string,
    { text = primary, hover = 0.08, pressed = 0.12 } = {},
) {
    const channels = hexChannels(primary);
    if (!channels)
        throw new Error("Secondary buttons require a hex primary color");
    const rgb = channels.join(", ");
    return {
        "on-button-secondary": text,
        "button-secondary-hover": `rgba(${rgb}, ${hover})`,
        "button-secondary-pressed": `rgba(${rgb}, ${pressed})`,
    };
}
