import { createContext, useContext } from "react";

interface Shell {
    /** the filter bar's height as drawn, its open filters and border included, or zero on a page without one (px) */
    filterBarHeight: number;
    setFilterBarHeight: (height: number) => void;
}

/** without a provider, a shell with no filter bar, so a part of the page can be drawn on its own */
export const ShellContext = createContext<Shell>({
    filterBarHeight: 0,
    setFilterBarHeight: () => {},
});

/** the state the bars around the page share with what they surround */
export const useShell = () => useContext(ShellContext);

/** finds the floating bar from outside the page frame, where the shell's context doesn't reach */
export const bottomBarId = "bottom-bar";
