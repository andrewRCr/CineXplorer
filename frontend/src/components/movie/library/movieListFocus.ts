export type MoviePlaceReveal = "focused" | "unfocused";

export function hasNoPlaceFocus(
    field: HTMLElement,
    target: EventTarget | null,
) {
    return (
        target === null ||
        target === field.ownerDocument.body ||
        target === field.closest('[role="dialog"]')
    );
}

const menuTrigger = 'button[aria-haspopup="menu"]';
const controlSelectors = [
    // a film's place is its field while being edited and its badge otherwise
    "input, [data-place-badge]",
    "[data-list-membership]",
    menuTrigger,
];

const movieListControls = (item: Element) =>
    Array.from(item.querySelectorAll<HTMLElement>("a[href], input, button"));

export function describeMovieListControl(item: Element, element: HTMLElement) {
    // React focus events can originate from the card's portaled menu
    const control = item.contains(element)
        ? element
        : item.querySelector<HTMLElement>(menuTrigger);
    return {
        index: control ? movieListControls(item).indexOf(control) : -1,
        selector: control
            ? controlSelectors.find((selector) => control.matches(selector))
            : undefined,
    };
}

export type MovieListControl = ReturnType<typeof describeMovieListControl>;

export function matchingMovieListControl(
    item: Element,
    { selector, index }: MovieListControl,
) {
    const controls = movieListControls(item);
    return (
        (selector
            ? item.querySelector<HTMLElement>(selector)
            : controls[index]) ?? controls[0]
    );
}

export function neighborAfterRemoval(
    previous: readonly number[],
    remaining: readonly number[],
    removed: number,
) {
    const index = previous.indexOf(removed);
    if (index === -1) return undefined;
    const survivors = new Set(remaining);
    return (
        previous.slice(index + 1).find((id) => survivors.has(id)) ??
        previous
            .slice(0, index)
            .reverse()
            .find((id) => survivors.has(id))
    );
}

/** overlays receive Escape before the field can discard its draft */
export function keepOverlayOpenForPlaceDraft(event: KeyboardEvent) {
    if (
        event.target instanceof HTMLElement &&
        event.target.hasAttribute("data-place-draft")
    )
        event.preventDefault();
}
