/**
 * the TMDB ID in a page's address, or NaN if it isn't a whole number. Number alone would read other forms, such as
 * "0x1" or a blank, as an ID.
 */
export function tmdbIdFrom(address: string | undefined): number {
    return /^\d+$/.test(address ?? "") ? Number(address) : NaN;
}
