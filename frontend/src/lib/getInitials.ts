/** the first letters of a name's first and last words, for a person with no photo */
export function getInitials(name: string) {
    const [first = "", ...otherWords] = name.trim().split(/\s+/);
    const last = otherWords.at(-1) ?? "";
    return [first, last]
        .map((word) => Array.from(word)[0] ?? "")
        .join("")
        .toUpperCase();
}
