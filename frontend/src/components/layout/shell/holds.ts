const list = '[role="combobox"], [aria-haspopup="dialog"]';
const accountButton = '[aria-haspopup="menu"]';

const isMarkedOpen = (control: Element) =>
    control.getAttribute("aria-expanded") === "true";

/** whether a control in the filter bar opens something: the sort menu, a filter's pop-up or a list inside one */
export const isFilterList = (control: Element) => control.matches(list);

export const isAccountButton = (control: Element) =>
    control.matches(accountButton);

/** whether one of the filter bar's lists is open. the buttons are found anew each time, since a page can redraw them */
export const hasOpenList = (filterBar: Element | null) =>
    [...(filterBar?.querySelectorAll(list) ?? [])].some(isMarkedOpen);

/**
 * whether the account menu is open from the narrow row's button, which phone search and sign-in each replace. a scroll
 * closes it, and until it has, the bars wait for its button to take focus back
 */
export const hasOpenMenu = (narrowRow: Element | null) =>
    [...(narrowRow?.querySelectorAll(accountButton) ?? [])].some(isMarkedOpen);
