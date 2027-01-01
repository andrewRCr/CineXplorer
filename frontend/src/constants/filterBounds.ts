/**
 * the years a filter can hold. From stops at this year, and To at the end of its decade, since choosing a decade sets
 * the decade's last year
 */
export function filterYears(today = new Date()) {
    const current = today.getFullYear();
    return { first: 1900, current, last: current - (current % 10) + 9 };
}

/** the ratings a filter can hold, and how far apart the ones it offers are */
export const filterRatings = { lowest: 0, highest: 10, step: 0.5 };
