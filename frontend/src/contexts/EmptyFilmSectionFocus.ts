import { createContext } from "react";

/** a page control to focus when a film section goes away after Retry */
export const EmptyFilmSectionFocus = createContext<
    (() => HTMLElement | null) | null
>(null);
