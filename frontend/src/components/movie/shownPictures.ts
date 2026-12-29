// the address of each picture this tab has shown
const shownAddresses = new Set<string>();

export const hasShownPicture = (address: string) => shownAddresses.has(address);

export function rememberShownPicture(address: string) {
    shownAddresses.add(address);
}
