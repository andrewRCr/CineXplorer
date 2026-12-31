// the address of each picture this tab has shown
const shownAddresses = new Set<string>();
// those that are still fading in for the first time
const fadingAddresses = new Set<string>();

export const hasShownPicture = (address: string) => shownAddresses.has(address);

/** whether a picture that loads now fades in: a new one, or another copy of one whose own first fade still runs */
export const isFirstShowing = (address: string) =>
    !shownAddresses.has(address) || fadingAddresses.has(address);

export function rememberShownPicture(address: string) {
    shownAddresses.add(address);
}

/** notes a first fade, and gives what ends it */
export function startFirstFade(address: string) {
    fadingAddresses.add(address);
    return () => {
        fadingAddresses.delete(address);
    };
}
