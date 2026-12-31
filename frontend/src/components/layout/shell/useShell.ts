import { createContext, createRef, useContext, type RefObject } from "react";

/** a page's filter bar, as the shell needs it */
export interface FilterBar {
    element: HTMLElement;
    /** drops every edit in the advanced filters' fields that hasn't been applied */
    discardEdits: () => void;
    closeFilters: () => void;
}

/** opens a bar's search if it isn't open, with focus in its field and these words there */
export type SearchFor = (words: string) => void;

interface Shell {
    /** the filter bar's height as drawn, its open filters and border included, or zero on a page without one (px) */
    filterBarHeight: number;
    setFilterBarHeight: (height: number) => void;
    /** whether the window is a phone's, where the bars fold to one button as the page scrolls down */
    isPhone: boolean;
    /** whether the bars are folded, or on their way to it */
    isFolded: boolean;
    /** whether what a fold hides is out of reach: from just after focus has left it until it starts to show again */
    isOutOfReach: boolean;
    /** whether the bottom bar's links are out of reach: with the rest, and while open filters cover them */
    areLinksOutOfReach: boolean;
    /** how far open filters reach down over the bottom bar (px) */
    filtersOverBottomBar: number;
    /** whether the folded button is there, so that focus can move to it, or from it, before the other goes */
    isButtonShown: boolean;
    /** opens the bars at once; they then fold only after 15px more */
    open: () => void;
    /** opens them for a press of the folded button, whose focus goes on to the current page's link */
    openFromButton: () => void;
    /** whether the top bar is holding its controls for the first sign-in read */
    isTopBarWaiting: boolean;
    /** whether the search field has taken the narrow top bar's row, which keeps the bars open */
    isSearchOpen: boolean;
    setSearchOpen: (open: boolean) => void;
    /** the wide top bar and the narrow one each hand over their search, and null as they go */
    setBarSearch: (bar: "wide" | "narrow", search: SearchFor | null) => void;
    /** puts these words in the search of whichever top bar shows, for the visitor to correct */
    searchFor: SearchFor;
    /**
     * the narrow top bar's row hands itself over, and null as it goes: its account menu keeps the bars open until a
     * scroll has closed it
     */
    setNarrowRow: (row: HTMLElement | null) => void;
    /** a page's filter bar hands itself over, and null as it goes: its lists keep the bars open */
    setFilterBar: (bar: FilterBar | null) => void;
    setFiltersOpen: (open: boolean) => void;
    foldedButton: RefObject<HTMLButtonElement | null>;
    /** the link focus goes to as the folded button goes: the current page's, or Home's */
    returnLink: RefObject<HTMLAnchorElement | null>;
}

/** without a provider, an open shell with no filter bar, so a part of the page can be drawn on its own */
export const ShellContext = createContext<Shell>({
    filterBarHeight: 0,
    setFilterBarHeight: () => {},
    isPhone: false,
    isFolded: false,
    isOutOfReach: false,
    areLinksOutOfReach: false,
    filtersOverBottomBar: 0,
    isButtonShown: false,
    open: () => {},
    openFromButton: () => {},
    isTopBarWaiting: false,
    isSearchOpen: false,
    setSearchOpen: () => {},
    setBarSearch: () => {},
    searchFor: () => {},
    setNarrowRow: () => {},
    setFilterBar: () => {},
    setFiltersOpen: () => {},
    foldedButton: createRef(),
    returnLink: createRef(),
});

/** the state the bars around the page share with what they surround */
export const useShell = () => useContext(ShellContext);

/** marks a part that a fold hides, so focus inside it can be found and moved first */
export const foldingPart = { "data-folds": "" };
