/** marks the filters under the filter row, whose lists count as open only while the filters are */
export const filterDrawer = { "data-filter-drawer": "" };

const list = '[role="combobox"], [aria-haspopup="dialog"]';
const accountButton = '[aria-haspopup="menu"]';

const isInClosedDrawer = (control: Element) =>
    control.closest("[data-filter-drawer]")?.hasAttribute("inert") ?? false;

const isMarkedOpen = (control: Element) =>
    control.getAttribute("aria-expanded") === "true";

/**
 * the filter bar's lists: Genre, Year and Sort, and under them the Language list and the genre picker. the button that
 * opens the filters is marked open too, and is none of these.
 */
export const isFilterList = (control: Element) =>
    control.matches(list) && !isInClosedDrawer(control);

export const isAccountButton = (control: Element) =>
    control.matches(accountButton);

/** whether one of the filter bar's lists is open. the buttons are found anew each time, since a page can redraw them */
export const hasOpenList = (filterBar: Element | null) =>
    [...(filterBar?.querySelectorAll(list) ?? [])].some(
        (control) => isMarkedOpen(control) && !isInClosedDrawer(control),
    );

/** whether an element is one a visitor types in */
export const isField = (element: EventTarget | null) =>
    element instanceof HTMLInputElement && element.matches(":read-write");

/** whether a field of the filter bar has focus. a phone's browser scrolls the page to show it above the keyboard */
export const hasFocusedField = (filterBar: Element | null) =>
    isField(document.activeElement) &&
    !!filterBar?.contains(document.activeElement);

/**
 * whether the account menu is open from the narrow row's button, which phone search and sign-in each replace. a scroll
 * closes it, and until it has, the bars wait for its button to take focus back
 */
export const hasOpenMenu = (narrowRow: Element | null) =>
    [...(narrowRow?.querySelectorAll(accountButton) ?? [])].some(isMarkedOpen);
