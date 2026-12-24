import { createContext } from "react";

/**
 * the part of a page that the cards inside it save from, for a list elsewhere on the page that answers those saves
 * differently. a save carries it, and so does its Undo
 */
export const SaveOrigin = createContext<symbol | undefined>(undefined);
